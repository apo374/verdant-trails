// ============================================================
//  地形：メッシュ生成・高さ取得・地面テクスチャの描画
// ============================================================
import * as THREE from '../../vendor/three.module.js?v=20261211-223232';
import { WORLD } from '../config.js?v=20261211-223232';
import { Simplex, mulberry32, smoothstep, clamp } from './noise.js?v=20261211-223232';
import { makeCanvas, detailTexture } from './textures.js?v=20261211-223232';

export class Terrain {
  constructor(recipe, stage, quality) {
    this.recipe = recipe;
    this.stage = stage;
    this.size = WORLD.size;
    this.half = this.size / 2;
    this.seg = quality.terrainSeg;
    this.cell = this.size / this.seg;
    const N = this.seg + 1;
    this.N = N;
    this.h = new Float32Array(N * N);
    for (let iz = 0; iz < N; iz++) {
      const z = -this.half + iz * this.cell;
      for (let ix = 0; ix < N; ix++) {
        const x = -this.half + ix * this.cell;
        this.h[ix + iz * N] = recipe.height(x, z);
      }
    }
  }

  heightAt(x, z) {
    const N = this.N;
    let fx = (x + this.half) / this.cell, fz = (z + this.half) / this.cell;
    fx = clamp(fx, 0, this.seg - 1e-4); fz = clamp(fz, 0, this.seg - 1e-4);
    const ix = Math.floor(fx), iz = Math.floor(fz);
    const u = fx - ix, v = fz - iz;
    const ha = this.h[ix + iz * N], hb = this.h[ix + (iz + 1) * N];
    const hc = this.h[ix + 1 + (iz + 1) * N], hd = this.h[ix + 1 + iz * N];
    if (u + v <= 1) return ha + (hd - ha) * u + (hb - ha) * v;
    return hc + (hb - hc) * (1 - u) + (hd - hc) * (1 - v);
  }

  // 橋：点が橋の上なら床の高さを返す（margin で判定を広げられる）
  bridgeAt(x, z, margin = 0) {
    for (const b of this.recipe.bridges || []) {
      const dx = b.bx - b.ax, dz = b.bz - b.az, L = Math.hypot(dx, dz);
      const t = ((x - b.ax) * dx + (z - b.az) * dz) / (L * L);
      const lat = Math.abs((x - b.ax) * dz - (z - b.az) * dx) / L;
      if (t >= -0.03 && t <= 1.03 && lat <= b.width / 2 + 0.25 + margin) {
        const tc = Math.min(1, Math.max(0, t));
        return b.y0 + (b.y1 - b.y0) * tc + b.arch * Math.sin(Math.PI * tc);
      }
    }
    return null;
  }

  onBridge(x, z, margin = 0) { return this.bridgeAt(x, z, margin) !== null; }

  // 歩ける面の高さ（地形、または橋の床）
  groundAt(x, z) {
    const b = this.bridgeAt(x, z);
    return b === null ? this.heightAt(x, z) : Math.max(b, this.heightAt(x, z));
  }

  // 勾配（m/m）
  slopeAt(x, z) {
    const e = 1.0;
    const dx = (this.heightAt(x + e, z) - this.heightAt(x - e, z)) / (2 * e);
    const dz = (this.heightAt(x, z + e) - this.heightAt(x, z - e)) / (2 * e);
    return Math.hypot(dx, dz);
  }

  gradAt(x, z) {
    const e = 1.0;
    return [(this.heightAt(x + e, z) - this.heightAt(x - e, z)) / (2 * e), (this.heightAt(x, z + e) - this.heightAt(x, z - e)) / (2 * e)];
  }

  buildMesh(groundTexture) {
    const N = this.N, seg = this.seg;
    const pos = new Float32Array(N * N * 3), uv = new Float32Array(N * N * 2);
    for (let iz = 0; iz < N; iz++) for (let ix = 0; ix < N; ix++) {
      const i = ix + iz * N;
      pos[i * 3] = -this.half + ix * this.cell;
      pos[i * 3 + 1] = this.h[i];
      pos[i * 3 + 2] = -this.half + iz * this.cell;
      uv[i * 2] = ix / seg; uv[i * 2 + 1] = 1 - iz / seg;
    }
    const idx = new Uint32Array(seg * seg * 6);
    let k = 0;
    for (let iz = 0; iz < seg; iz++) for (let ix = 0; ix < seg; ix++) {
      const a = ix + iz * N, b = ix + (iz + 1) * N, c = ix + 1 + (iz + 1) * N, d = ix + 1 + iz * N;
      idx[k++] = a; idx[k++] = b; idx[k++] = d;
      idx[k++] = b; idx[k++] = c; idx[k++] = d;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();

    const mat = new THREE.MeshLambertMaterial({ map: groundTexture });
    const detail = detailTexture();
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.detailMap = { value: detail };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nuniform sampler2D detailMap;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          float dA = texture2D(detailMap, vWPos.xz * 0.31).r;
          float dB = texture2D(detailMap, vWPos.xz * 0.043 + 0.37).r;
          float dist = length(vWPos - cameraPosition);
          float near = 1.0 - smoothstep(25.0, 90.0, dist);
          diffuseColor.rgb *= mix(1.0, dA * 2.0, 0.38 * near) * mix(1.0, dB * 2.0, 0.16);`);
    };
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'terrain';
    this.mesh = mesh;
    return mesh;
  }

  // 地面の色テクスチャを描く（道は Canvas のストロークでくっきり描画）
  paintGround(quality, trees = []) {
    const st = this.stage, P = st.palette, recipe = this.recipe;
    const W = quality.terrainSeg >= 180 ? 2048 : 1024;
    const LOW = 384;
    const n = new Simplex(st.seed + 99), rnd = mulberry32(st.seed + 5);
    const low = makeCanvas(LOW), lg = low.getContext('2d');
    const img = lg.createImageData(LOW, LOW);
    const C = (h) => new THREE.Color(h);
    const gA = C(P.grassA), gB = C(P.grassB), fl = C(P.floor), fl2 = C(P.floor2), rk = C(P.rock), sd = C(P.sand);
    const wetSand = sd.clone().multiplyScalar(0.72);
    const bed = C('#6a6250');
    const tmp = new THREE.Color(), t2 = new THREE.Color();
    const forestFloor = recipe.surfaceDefault === 'leaves';
    const snowC = st.season && st.season.snow ? C(st.season.snow) : null;
    for (let py = 0; py < LOW; py++) for (let px = 0; px < LOW; px++) {
      const x = -this.half + (px + 0.5) / LOW * this.size, z = -this.half + (py + 0.5) / LOW * this.size;
      const h = this.heightAt(x, z), s = this.slopeAt(x, z);
      const m1 = n.fbm(x / 40, z / 40, 3) * 0.5 + 0.5, m2 = n.noise(x / 9, z / 9) * 0.5 + 0.5;
      tmp.copy(gA).lerp(gB, clamp(m1 * 0.9 + m2 * 0.25 - 0.1, 0, 1));
      if (forestFloor) { t2.copy(fl).lerp(fl2, m2); tmp.lerp(t2, clamp(0.55 + (m1 - 0.5) * 0.9, 0, 1)); }
      // 斜面・岩
      const rock = clamp(Math.max(smoothstep(0.55, 1.0, s), recipe.rockiness(x, z) * smoothstep(0.15, 0.4, s + 0.15)), 0, 1);
      t2.copy(rk).offsetHSL(0, 0, (m2 - 0.5) * 0.12);
      tmp.lerp(t2, rock * 0.9);
      // 砂
      const sw = recipe.sandWeight(x, z);
      if (sw > 0) { t2.copy(sd).offsetHSL(0, 0, (m2 - 0.5) * 0.06); tmp.lerp(t2, sw); }
      // 雪（冬）：急斜面と波打ち際の砂には積もりにくい
      if (snowC) {
        const cover = 0.96 * (1 - smoothstep(0.75, 1.2, s)) * (1 - sw * 0.85);
        t2.copy(snowC).offsetHSL(0, 0, (m2 - 0.5) * 0.05 + (m1 - 0.5) * 0.04);
        tmp.lerp(t2, cover);
      }
      // 水辺・水中
      const wl = recipe.waterLevelAt(x, z);
      if (wl > -1e5) {
        const depth = wl - h;
        if (depth > -0.6) tmp.lerp(sw > 0.3 ? wetSand : t2.copy(tmp).multiplyScalar(0.7), smoothstep(-0.6, 0.05, depth) * 0.8);
        if (depth > 0) tmp.lerp(bed, smoothstep(0, 1.6, depth) * 0.7);
      }
      const i = (py * LOW + px) * 4;
      img.data[i] = tmp.r * 255; img.data[i + 1] = tmp.g * 255; img.data[i + 2] = tmp.b * 255; img.data[i + 3] = 255;
    }
    lg.putImageData(img, 0, 0);

    const c = makeCanvas(W), g = c.getContext('2d');
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(low, 0, 0, W, W);
    const ppm = W / this.size;
    const toPx = (x) => (x + this.half) * ppm;

    // 木の根元の陰（AO）
    for (const t of trees) {
      const r = (t.scale * (t.type === 'palm' ? 1.4 : 2.6)) * ppm;
      const gr = g.createRadialGradient(toPx(t.x), toPx(t.z), 0, toPx(t.x), toPx(t.z), r);
      gr.addColorStop(0, 'rgba(20,18,10,0.42)'); gr.addColorStop(1, 'rgba(20,18,10,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(toPx(t.x), toPx(t.z), r, 0, Math.PI * 2); g.fill();
    }

    // 落ち葉・小さな斑点
    const speck = snowC ? ['#ffffff', '#d6dde6', '#c4ccd6', '#e8eef4'] : forestFloor ? ['#8a5a2a', '#a8742e', '#5b3d22', '#9a8a40', '#6e4a2a'] : ['#4d6a2a', '#8fa04a', '#a59a60'];
    const nSpeck = forestFloor ? 26000 : 12000;
    for (let i = 0; i < nSpeck; i++) {
      g.fillStyle = speck[(rnd() * speck.length) | 0]; g.globalAlpha = 0.25 + rnd() * 0.35;
      const s = (0.5 + rnd() * 1.3) * (W / 1024);
      g.fillRect(rnd() * W, rnd() * W, s, s);
    }
    g.globalAlpha = 1;

    // 道
    const dirt = C(P.dirt);
    g.lineJoin = 'round'; g.lineCap = 'round';
    for (const p of recipe.pathList) {
      const trace = () => { g.beginPath(); p.pts.forEach(([x, z], i) => (i ? g.lineTo(toPx(x), toPx(z)) : g.moveTo(toPx(x), toPx(z)))); };
      const d1 = dirt.clone().offsetHSL(0, -0.05, -0.05);
      g.strokeStyle = `#${d1.getHexString()}`; g.globalAlpha = 0.28; g.lineWidth = (p.width + 2.6) * ppm; trace(); g.stroke();
      g.globalAlpha = 0.5; g.lineWidth = (p.width + 0.8) * ppm; trace(); g.stroke();
      g.strokeStyle = `#${dirt.getHexString()}`; g.globalAlpha = 0.85; g.lineWidth = p.width * 0.78 * ppm; trace(); g.stroke();
      if (p.kind === 'track') {
        // 轍の間に残る草
        g.strokeStyle = snowC ? st.season.snow : P.grassA; g.globalAlpha = 0.55; g.lineWidth = p.width * 0.22 * ppm; trace(); g.stroke();
      }
    }
    g.globalAlpha = 1;
    // 道の上の小石
    for (const p of recipe.pathList) {
      for (let i = 0; i < p.pts.length; i++) {
        if (rnd() < 0.5) continue;
        const [x, z] = p.pts[i];
        for (let k = 0; k < 6; k++) {
          g.fillStyle = rnd() < 0.5 ? 'rgba(70,58,40,0.5)' : 'rgba(190,175,150,0.5)';
          g.fillRect(toPx(x + (rnd() - 0.5) * p.width), toPx(z + (rnd() - 0.5) * p.width), 1.5 * ppm * 0.4, 1.5 * ppm * 0.4);
        }
      }
    }
    // 畑（草原）
    for (const pr of recipe.props) {
      if (pr.type !== 'field') continue;
      g.save(); g.translate(toPx(pr.x), toPx(pr.z)); g.rotate(0.3);
      g.fillStyle = snowC ? '#d9dde0' : '#6b5236'; g.globalAlpha = 0.9; g.fillRect(-11 * ppm, -9 * ppm, 22 * ppm, 18 * ppm);
      g.strokeStyle = '#4a3622'; g.lineWidth = 0.5 * ppm;
      for (let r = -8; r <= 8; r += 1.4) { g.beginPath(); g.moveTo(-11 * ppm, r * ppm); g.lineTo(11 * ppm, r * ppm); g.stroke(); }
      g.restore(); g.globalAlpha = 1;
    }

    this.groundCanvas = c; // 地図にも使う
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    return t;
  }

  // 足音用の地面の種類
  surfaceAt(x, z) {
    const r = this.recipe;
    if (this.onBridge(x, z)) return 'wood';
    const h = this.heightAt(x, z);
    const wl = r.waterLevelAt(x, z);
    if (wl > -1e5 && wl - h > 0.12) return 'water';
    const pe = r.paths.edgeDist(x, z);
    if (pe < 0.2) return this._snowy('dirt');
    if (r.sandWeight(x, z) > 0.5) return r.water && r.water[0] && r.water[0].type === 'river' ? 'gravel' : 'sand';
    if (r.rockiness(x, z) > 0.6 && this.slopeAt(x, z) > 0.3) return 'rock';
    return this._snowy(r.surfaceDefault || 'grass');
  }

  _snowy(surf) {
    return this.stage.season && this.stage.season.snow && /^(grass|leaves|dirt|gravel)$/.test(surf) ? 'snow' : surf;
  }

  dispose() {
    if (this.mesh) { this.mesh.geometry.dispose(); this.mesh.material.map?.dispose(); this.mesh.material.dispose(); }
  }
}
