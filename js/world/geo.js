// ジオメトリ生成の補助関数
import * as THREE from '../../vendor/three.module.js?v=20261210-224710';

// 複数の BufferGeometry を1つに結合（position/normal/uv/color）
export function mergeGeometries(list) {
  const geos = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let total = 0;
  for (const g of geos) total += g.attributes.position.count;
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2), col = new Float32Array(total * 3);
  let o = 0;
  for (const g of geos) {
    const n = g.attributes.position.count;
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    if (g.attributes.color) col.set(g.attributes.color.array, o * 3);
    else col.fill(1, o * 3, (o + n) * 3);
    o += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

export function setColor(geo, r, g, b) {
  const n = geo.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = r; c[i * 3 + 1] = g; c[i * 3 + 2] = b; }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geo;
}

// 葉のカード（四角形）を球状の房に並べる。法線は房の中心から外向きにして柔らかい陰影に
export function foliageCards(centers, rnd, opts = {}) {
  const parts = [];
  const tmp = new THREE.Vector3();
  for (const c of centers) {
    const cards = c.cards || 4;
    for (let k = 0; k < cards; k++) {
      const s = c.size * (0.8 + rnd() * 0.4);
      const g = new THREE.PlaneGeometry(s, s);
      g.rotateX((rnd() - 0.5) * Math.PI);
      g.rotateY(rnd() * Math.PI * 2);
      g.rotateZ((rnd() - 0.5) * 0.8);
      g.translate(c.x + (rnd() - 0.5) * c.size * 0.5, c.y + (rnd() - 0.5) * c.size * 0.4, c.z + (rnd() - 0.5) * c.size * 0.5);
      const p = g.attributes.position, nrm = g.attributes.normal;
      const col = new Float32Array(p.count * 3);
      const tint = 0.85 + rnd() * 0.3;
      for (let i = 0; i < p.count; i++) {
        tmp.set(p.getX(i) - (opts.cx || 0), p.getY(i) - (opts.cy || c.y), p.getZ(i) - (opts.cz || 0)).normalize();
        tmp.y = tmp.y * 0.8 + 0.25;
        tmp.normalize();
        nrm.setXYZ(i, tmp.x, tmp.y, tmp.z);
        // 下側・内側を暗く（疑似アンビエントオクルージョン）
        const yRel = (p.getY(i) - (opts.bottom ?? 0)) / ((opts.top ?? 1) - (opts.bottom ?? 0));
        const ao = (0.55 + 0.45 * Math.min(1, Math.max(0, yRel))) * tint;
        col[i * 3] = ao; col[i * 3 + 1] = ao; col[i * 3 + 2] = ao;
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      parts.push(g);
    }
  }
  return mergeGeometries(parts);
}

// 曲がった枝・幹（テーパー付き円柱を曲線に沿わせる）
export function bentTube(points, r0, r1, radial = 7, opts = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const segs = opts.segs || 8;
  const pos = [], nor = [], uv = [], idx = [];
  const frames = curve.computeFrenetFrames(segs, false);
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, c = curve.getPointAt(t);
    let r = r0 + (r1 - r0) * t;
    if (opts.flare && t < 0.12) r *= 1 + (0.12 - t) * opts.flare;
    const N = frames.normals[i], B = frames.binormals[i];
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const nx = N.x * ca + B.x * sa, ny = N.y * ca + B.y * sa, nz = N.z * ca + B.z * sa;
      pos.push(c.x + nx * r, c.y + ny * r, c.z + nz * r);
      nor.push(nx, ny, nz);
      uv.push(j / radial * (opts.uRepeat || 1), t * (opts.vRepeat || 2));
    }
  }
  const R = radial + 1;
  for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) {
    const a = i * R + j, b = a + 1, c = a + R, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// 垂れ下がる帯（シダ・ヤシの葉など）
export function droopStrip(len, width, droop, segs = 6, twist = 0) {
  const pos = [], uv = [], nor = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const z = t * len, y = -droop * t * t;
    const w = width * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.95)) * 0.5 + width * 0.08;
    const tw = twist * t;
    pos.push(-w * Math.cos(tw), y + w * Math.sin(tw) * 0.3, z, w * Math.cos(tw), y - w * Math.sin(tw) * 0.3, z);
    uv.push(0, t, 1, t);
    nor.push(0, 1, 0, 0, 1, 0);
  }
  for (let i = 0; i < segs; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

// 風で揺れる頂点シェーダーを差し込む（高さに応じて揺れる）
// snow: 上を向いた面を白くする量（冬の積雪）
export function addWind(material, uniforms, { strength = 0.25, heightScale = 0.1, freq = 1.2, instanced = true, snow = 0 } = {}) {
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uniforms.uTime;
    sh.uniforms.uWind = uniforms.uWind;
    if (snow > 0) {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvUp = normal.y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <color_fragment>', `#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.95, 0.98), ${snow.toFixed(2)} * smoothstep(0.2, 0.7, vUp));`);
    }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          vec3 ip = ${instanced ? 'vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2])' : 'vec3(0.0)'};
          float hh = max(position.y, 0.0) * ${heightScale.toFixed(3)};
          float ph = ip.x * 0.13 + ip.z * 0.17;
          float sway = sin(uTime * ${freq.toFixed(2)} + ph) * 0.7 + sin(uTime * ${(freq * 2.3).toFixed(2)} + ph * 1.7 + position.x) * 0.3;
          transformed.x += sway * hh * hh * ${strength.toFixed(3)} * uWind;
          transformed.z += sway * hh * hh * ${(strength * 0.6).toFixed(3)} * uWind * 0.7;
        }`);
  };
  material.customProgramCacheKey = () => 'wind' + strength + heightScale + freq + instanced + snow;
}
