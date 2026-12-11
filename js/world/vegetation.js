// ============================================================
//  植生：樹木・低木・シダ・岩（インスタンシング＋チャンク分割）と草
// ============================================================
import * as THREE from '../../vendor/three.module.js?v=20261211-223232';
import { mulberry32, hash2, smoothstep, clamp } from './noise.js?v=20261211-223232';
import { mergeGeometries, foliageCards, bentTube, droopStrip, addWind, setColor } from './geo.js?v=20261211-223232';
import { barkTexture, leafClusterTexture, frondTexture, rockTexture } from './textures.js?v=20261211-223232';

// ---------------- 樹木のジオメトリ ----------------
function broadleafGeo(seed, big = false, lo = false, bare = false) {
  const rnd = mulberry32(seed);
  const H = big ? 9 : 6.2;
  const lean = (rnd() - 0.5) * 0.6;
  const trunkPts = [[0, -0.4, 0], [lean * 0.2, H * 0.35, 0.1], [lean * 0.6, H * 0.7, -0.1], [lean, H, 0]];
  const parts = [lo ? bentTube([trunkPts[0], trunkPts[3]], 0.36, 0.16, 4, { segs: 1, vRepeat: 3 }) : bentTube(trunkPts, big ? 0.75 : 0.36, big ? 0.32 : 0.16, 9, { flare: big ? 9 : 6, segs: 8, vRepeat: 3 })];
  // 冬は葉がないので枝を増やし、小枝もつける
  const nb = bare ? (lo ? 5 : 9) : lo ? 0 : big ? 7 : 4;
  for (let i = 0; i < nb; i++) {
    const a = (i / nb) * Math.PI * 2 + rnd();
    const y0 = H * (0.5 + rnd() * 0.35), L = (big ? 4.5 : bare ? 3.0 : 2.4) * (0.7 + rnd() * 0.5);
    const end = [Math.cos(a) * L, y0 + L * 0.6, Math.sin(a) * L];
    parts.push(bentTube([[lean * 0.6, y0, 0], [Math.cos(a) * L * 0.5, y0 + L * 0.35, Math.sin(a) * L * 0.5], end], big ? 0.22 : 0.11, 0.03, lo ? 3 : 5, { segs: lo ? 2 : 4 }));
    if (bare && !lo) for (let k = 0; k < 3; k++) {
      const b = a + (rnd() - 0.5) * 1.6, t = 0.45 + k * 0.2, l2 = L * 0.45;
      const sx = Math.cos(a) * L * t, sz = Math.sin(a) * L * t, sy = y0 + L * 0.35 * t * 1.6;
      parts.push(bentTube([[sx, sy, sz], [sx + Math.cos(b) * l2 * 0.6, sy + l2 * 0.5, sz + Math.sin(b) * l2 * 0.6], [sx + Math.cos(b) * l2, sy + l2 * 0.9, sz + Math.sin(b) * l2]], 0.035, 0.01, 3, { segs: 2 }));
    }
  }
  const trunk = mergeGeometries(parts);
  const R = big ? 6.8 : 3.4, cy = H + (big ? 2.2 : 1.2), ry = big ? 4.2 : 2.6;
  const centers = [];
  const nc = lo ? 4 : big ? 26 : 12;
  for (let i = 0; i < nc; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * R * (lo ? 0.5 : 0.78);
    centers.push({ x: Math.cos(a) * r + lean, y: cy + (rnd() - 0.4) * ry * (lo ? 0.6 : 1.1), z: Math.sin(a) * r, size: (big ? 4.4 : lo ? 4.6 : 3.0) * (0.8 + rnd() * 0.4), cards: lo ? 2 : 3 });
  }
  centers.push({ x: lean, y: cy + ry * 0.6, z: 0, size: big ? 5 : lo ? 4.4 : 3.2, cards: lo ? 2 : 3 });
  const foliage = foliageCards(centers, rnd, { cx: lean, cy, cz: 0, bottom: cy - ry, top: cy + ry });
  return { trunk, foliage, height: cy + ry, radius: R };
}

function coniferGeo(seed, lo = false) {
  const rnd = mulberry32(seed);
  const H = 11 + rnd() * 2;
  const trunk = lo ? bentTube([[0, -0.4, 0], [0, H, 0]], 0.34, 0.08, 4, { segs: 1, vRepeat: 4 })
    : bentTube([[0, -0.4, 0], [0, H * 0.5, 0], [0, H, 0]], 0.34, 0.06, 7, { flare: 5, segs: 5, vRepeat: 4 });
  const parts = [];
  const tiers = lo ? 5 : 9;
  const tmp = new THREE.Vector3();
  for (let t = 0; t < tiers; t++) {
    const f = t / (tiers - 1);
    const y = 2.2 + f * (H - 2.0);
    const r = 3.1 * (1 - f) + 0.55;
    const cards = lo ? 3 : 5 + Math.round((1 - f) * 2);
    for (let k = 0; k < cards; k++) {
      const a = (k / cards) * Math.PI * 2 + t * 0.9 + rnd() * 0.3;
      const g = new THREE.PlaneGeometry(r * 1.5, r * (lo ? 1.6 : 1.25));
      g.rotateX(0.5);                 // 外側・下向きに垂れる枝葉
      g.translate(0, -r * 0.25, r * 0.42);
      g.rotateY(a);
      g.translate(0, y, 0);
      const p = g.attributes.position, nrm = g.attributes.normal, col = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        tmp.set(p.getX(i), (p.getY(i) - y) * 0.4 + 0.55, p.getZ(i)).normalize();
        nrm.setXYZ(i, tmp.x, tmp.y, tmp.z);
        const ao = (0.5 + 0.5 * f) * (0.85 + rnd() * 0.25);
        col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = ao;
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      parts.push(g);
    }
  }
  return { trunk, foliage: mergeGeometries(parts), height: H + 0.5, radius: 3.2 };
}

function pineGeo(seed, lo = false) {
  const rnd = mulberry32(seed);
  const H = 8 + rnd() * 2, lean = 1.2 + rnd() * 1.6;
  const trunkPts = [[0, -0.4, 0], [lean * 0.25, H * 0.3, 0], [lean * 0.55, H * 0.65, 0.3], [lean, H, 0]];
  const parts = [bentTube(trunkPts, 0.32, 0.12, 7, { flare: 4, segs: 7, vRepeat: 3 })];
  const pads = [];
  for (let i = 0; i < 5; i++) {
    const a = rnd() * Math.PI * 2, r = 0.5 + rnd() * 2.2;
    const y = H - 1.5 + rnd() * 2.2;
    pads.push([lean + Math.cos(a) * r, y, Math.sin(a) * r]);
    parts.push(bentTube([[lean * 0.7, H * 0.75, 0], [lean + Math.cos(a) * r, y, Math.sin(a) * r]], 0.1, 0.05, 4, { segs: 2 }));
  }
  const centers = [];
  for (const [x, y, z] of pads) for (let k = 0; k < 3; k++) centers.push({ x: x + (rnd() - 0.5) * 1.6, y: y + (rnd() - 0.5) * 0.4, z: z + (rnd() - 0.5) * 1.6, size: 2.2, cards: 3 });
  const foliage = foliageCards(centers, rnd, { cx: lean, cy: H - 1, cz: 0, bottom: H - 2.5, top: H + 1.2 });
  return { trunk: mergeGeometries(parts), foliage, height: H + 1.5, radius: 3 };
}

function palmGeo(seed, lo = false) {
  const rnd = mulberry32(seed);
  const H = 7 + rnd() * 2.5, bend = 1.5 + rnd() * 2;
  const top = [bend, H, 0];
  const trunk = bentTube([[0, -0.3, 0], [bend * 0.15, H * 0.4, 0], [bend * 0.55, H * 0.8, 0], top], 0.26, 0.17, 8, { segs: 10, vRepeat: 10 });
  const parts = [];
  const n = 10;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.3;
    const g = droopStrip(4.2 + rnd() * 1.2, 1.5, 2.0 + rnd(), 7, (rnd() - 0.5) * 0.6);
    g.rotateX(-0.35 - rnd() * 0.35);
    g.rotateY(a);
    g.translate(...top);
    const c = new Float32Array(g.attributes.position.count * 3).fill(0.85 + rnd() * 0.2);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    parts.push(g);
  }
  const nuts = [];
  for (let i = 0; i < 3; i++) {
    const s = new THREE.SphereGeometry(0.2, 7, 5);
    s.translate(top[0] + Math.cos(i * 2.1) * 0.3, top[1] - 0.35, Math.sin(i * 2.1) * 0.3);
    nuts.push(s);
  }
  const trunkAll = mergeGeometries([trunk, ...nuts]);
  return { trunk: trunkAll, foliage: mergeGeometries(parts), height: H + 1, radius: 3, frond: true };
}

function bushGeo(seed) {
  const rnd = mulberry32(seed);
  const centers = [];
  for (let i = 0; i < 5; i++) centers.push({ x: (rnd() - 0.5) * 1.4, y: 0.5 + rnd() * 0.5, z: (rnd() - 0.5) * 1.4, size: 1.3, cards: 3 });
  return foliageCards(centers, rnd, { cx: 0, cy: 0.3, cz: 0, bottom: 0, top: 1.4 });
}

function fernGeo(seed) {
  const rnd = mulberry32(seed);
  const parts = [];
  const n = 8;
  for (let i = 0; i < n; i++) {
    const g = droopStrip(0.9 + rnd() * 0.4, 0.42, 0.45, 5, 0);
    g.rotateX(-0.9 + rnd() * 0.3);
    g.rotateY((i / n) * Math.PI * 2 + rnd() * 0.4);
    const c = new Float32Array(g.attributes.position.count * 3).fill(0.8 + rnd() * 0.3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    parts.push(g);
  }
  return mergeGeometries(parts);
}

export function rockGeo(seed, mossy = false, mossColor = '#5f7a34', detail = 3) {
  const rnd = mulberry32(seed);
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position;
  const sx = 0.9 + rnd() * 0.5, sy = 0.55 + rnd() * 0.35, sz = 0.8 + rnd() * 0.5;
  const ph = rnd() * 10;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = 1 + 0.22 * Math.sin(v.x * 3.1 + ph) * Math.cos(v.z * 2.7 + ph) + 0.12 * Math.sin(v.y * 6 + v.x * 4 + ph) + 0.05 * Math.sin(v.x * 13 + v.z * 11);
    v.multiplyScalar(n);
    v.set(v.x * sx, v.y * sy, v.z * sz);
    if (v.y < -0.15) v.y = -0.15 + (v.y + 0.15) * 0.3;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  const nrm = g.attributes.normal, col = new Float32Array(p.count * 3);
  const moss = new THREE.Color(mossColor), stone = new THREE.Color(1, 1, 1), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const up = nrm.getY(i);
    const m = mossy ? smoothstep(0.45, 0.85, up) * 0.85 : 0;
    const ao = 0.55 + 0.45 * smoothstep(-0.15, 0.4, p.getY(i));
    c.copy(stone).lerp(moss, m).multiplyScalar(ao);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// ---------------- 衝突判定用の空間ハッシュ ----------------
export class Colliders {
  constructor(cell = 8) { this.cell = cell; this.map = new Map(); }
  _key(gx, gz) { return gx * 73856093 ^ gz * 19349663; }
  addCircle(x, z, r, tag = '') {
    const o = { kind: 'c', x, z, r, tag };
    this._insert(o, x - r, z - r, x + r, z + r);
    return o;
  }
  addSegment(ax, az, bx, bz, r) {
    const o = { kind: 's', ax, az, bx, bz, r };
    this._insert(o, Math.min(ax, bx) - r, Math.min(az, bz) - r, Math.max(ax, bx) + r, Math.max(az, bz) + r);
    return o;
  }
  _insert(o, x0, z0, x1, z1) {
    const c = this.cell;
    for (let gx = Math.floor(x0 / c); gx <= Math.floor(x1 / c); gx++) for (let gz = Math.floor(z0 / c); gz <= Math.floor(z1 / c); gz++) {
      const k = this._key(gx, gz);
      let a = this.map.get(k); if (!a) { a = []; this.map.set(k, a); } a.push(o);
    }
  }
  query(x, z) { return this.map.get(this._key(Math.floor(x / this.cell), Math.floor(z / this.cell))) || []; }
  // 円（プレイヤー）を障害物から押し出す
  resolve(pos, radius) {
    let hit = false;
    for (let iter = 0; iter < 3; iter++) {
      const seen = new Set();
      for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) {
        for (const o of this.query(pos.x + dx * radius, pos.z + dz * radius)) {
          if (seen.has(o)) continue; seen.add(o);
          let cx, cz;
          if (o.kind === 'c') { cx = o.x; cz = o.z; }
          else {
            const vx = o.bx - o.ax, vz = o.bz - o.az, l2 = vx * vx + vz * vz || 1;
            let t = ((pos.x - o.ax) * vx + (pos.z - o.az) * vz) / l2; t = clamp(t, 0, 1);
            cx = o.ax + vx * t; cz = o.az + vz * t;
          }
          const ddx = pos.x - cx, ddz = pos.z - cz, d = Math.hypot(ddx, ddz), min = o.r + radius;
          if (d < min && d > 1e-5) { pos.x = cx + (ddx / d) * min; pos.z = cz + (ddz / d) * min; hit = true; }
        }
      }
    }
    return hit;
  }
  nearestDist(x, z) {
    let best = Infinity;
    for (const o of this.query(x, z)) if (o.kind === 'c') best = Math.min(best, Math.hypot(x - o.x, z - o.z) - o.r);
    return best;
  }
}

// ---------------- 植生システム ----------------

export class Vegetation {
  constructor(scene, recipe, terrain, stage, quality) {
    this.scene = scene;
    this.objects = [];
    this.chunks = [];
    this.uniforms = { uTime: { value: 0 }, uWind: { value: stage.id === 'grassland' ? 1.4 : stage.id === 'coast' ? 1.2 : 0.8 } };
    this.trees = [];
    this.rocks = [];
    this.colliders = new Colliders();
    this._place(recipe, terrain, stage, quality);
  }

  _place(recipe, terrain, stage, quality) {
    const rnd = mulberry32(stage.seed * 7 + 1);
    const lim = 186;
    const clear = (x, z, pad = 0) => recipe.clearings.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + pad);
    const wet = (x, z, h, margin) => recipe.waterLevelAt(x, z) > h - margin;
    const lists = { broadleaf: [], conifer: [], pine: [], palm: [], bush: [], fern: [], rock: [] };
    const scale = quality.treeScale;
    // 樹木
    const C = 6.2;
    for (let gx = -lim; gx < lim; gx += C) for (let gz = -lim; gz < lim; gz += C) {
      const x = gx + rnd() * C, z = gz + rnd() * C;
      const h = terrain.heightAt(x, z), s = terrain.slopeAt(x, z);
      const veg = recipe.vegetation(x, z, h, s);
      const inside = Math.abs(x) < 168 && Math.abs(z) < 168;
      const dens = veg.tree * (inside ? scale : Math.max(scale, 0.8));
      if (rnd() < dens && s < 1.5 && !clear(x, z) && !wet(x, z, h, 0.6) && recipe.paths.edgeDist(x, z) > 1.8) {
        let r = rnd(), tot = 0, type = 'broadleaf';
        const ws = Object.entries(veg.types); const sum = ws.reduce((a, [, w]) => a + Math.max(0, w), 0);
        for (const [t, w] of ws) { tot += Math.max(0, w) / sum; if (r <= tot) { type = t; break; } }
        lists[type].push({ x, y: h, z, rot: rnd() * Math.PI * 2, scale: 0.75 + rnd() * 0.5, type });
      }
      // 低木・シダ
      for (let k = 0; k < 2; k++) {
        const bx = gx + rnd() * C, bz = gz + rnd() * C;
        const bh = terrain.heightAt(bx, bz);
        const v2 = k === 0 ? veg : recipe.vegetation(bx, bz, bh, 0);
        if (recipe.paths.edgeDist(bx, bz) < 0.9 || wet(bx, bz, bh, 0.25) || clear(bx, bz, -4)) continue;
        if (stage.season && stage.season.noUndergrowth) continue;
        if (rnd() < v2.bush * 0.6) lists.bush.push({ x: bx, y: bh, z: bz, rot: rnd() * 6.28, scale: 0.7 + rnd() * 0.7 });
        else if (rnd() < v2.fern * 0.9) lists.fern.push({ x: bx, y: bh, z: bz, rot: rnd() * 6.28, scale: 0.7 + rnd() * 0.6 });
      }
      // 岩
      if (rnd() < veg.rock * 1.4) {
        const rx = gx + rnd() * C, rz = gz + rnd() * C;
        if (recipe.paths.edgeDist(rx, rz) > 1.0 && !clear(rx, rz, -3)) {
          const sc = 0.4 + Math.pow(rnd(), 2.2) * 2.2;
          lists.rock.push({ x: rx, y: terrain.heightAt(rx, rz), z: rz, rot: rnd() * 6.28, scale: sc, variant: (rnd() * 3) | 0 });
        }
      }
    }
    // 固定の岩（props の boulder）
    const props = [...recipe.props, ...(stage.props || [])];
    for (const p of props) {
      if (p.type !== 'boulder') continue;
      let x = p.x, z = p.z;
      if (p.at) { const L = recipe.landmarks[p.at]; x = L[0] + (p.offset?.[0] || 0); z = L[1] + (p.offset?.[1] || 0); }
      lists.rock.push({ x, y: terrain.heightAt(x, z), z, rot: hash2(x | 0, z | 0) * 6.28, scale: p.s || 2, variant: Math.abs((x * 7) | 0) % 3, fixed: true });
    }
    this.lists = lists;
    for (const t of ['broadleaf', 'conifer', 'pine', 'palm']) for (const tr of lists[t]) {
      this.trees.push(tr);
      this.colliders.addCircle(tr.x, tr.z, (t === 'palm' ? 0.28 : 0.42) * tr.scale + 0.05, 'tree');
    }
    for (const r of lists.rock) { this.rocks.push(r); if (r.scale > 0.55) this.colliders.addCircle(r.x, r.z, r.scale * 0.82, 'rock'); }
  }

  build(stage) {
    const P = stage.palette;
    const leafTint = { broadleaf: '#7f9c47', conifer: '#56743c', pine: '#5a7440', palm: '#8a9a52', bush: '#6f8f3e', fern: '#7aa046' };
    const SE = stage.season || {};
    if (stage.id === 'grassland') leafTint.broadleaf = '#85a04a';
    if (stage.id === 'coast') leafTint.broadleaf = '#7d9a4c';
    const barkMat = new THREE.MeshLambertMaterial({ map: barkTexture('#5c4a36') });
    const palmBark = new THREE.MeshLambertMaterial({ map: barkTexture('#8a7a5e') });
    const mk = (tex, tint, wind) => {
      const c = new THREE.Color(tint);
      if (SE.leafTint) c.multiplyScalar(SE.leafTint);
      const m = new THREE.MeshLambertMaterial({ map: tex, color: c, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true });
      addWind(m, this.uniforms, { ...wind, snow: SE.snowOnTrees || 0 });
      return m;
    };
    const mats = {
      broadleaf: mk(leafClusterTexture('broad'), leafTint.broadleaf, { strength: 0.16, heightScale: 0.12, freq: 1.1 }),
      conifer: mk(leafClusterTexture('needle'), leafTint.conifer, { strength: 0.1, heightScale: 0.1, freq: 0.9 }),
      pine: mk(leafClusterTexture('needle'), leafTint.pine, { strength: 0.12, heightScale: 0.1, freq: 0.9 }),
      palm: mk(frondTexture('palm'), leafTint.palm, { strength: 0.22, heightScale: 0.12, freq: 1.3 }),
      bush: mk(leafClusterTexture('broad'), leafTint.bush, { strength: 0.3, heightScale: 0.8, freq: 1.6 }),
      fern: mk(frondTexture('fern'), leafTint.fern, { strength: 0.25, heightScale: 1.2, freq: 1.4 }),
    };
    const rockMat = new THREE.MeshLambertMaterial({ map: rockTexture(), color: P.rock, vertexColors: true });
    this.materials = [barkMat, palmBark, rockMat, ...Object.values(mats)];
    this.geometries = [];
    this.groups = [];
    const builders = { broadleaf: broadleafGeo, conifer: coniferGeo, pine: pineGeo, palm: palmGeo };
    const seeds = { broadleaf: [11, 23], conifer: [5, 17], pine: [3, 29], palm: [7, 19] };
    // 近景は精細、遠景は簡略モデル（距離で切り替え）
    for (const type of Object.keys(builders)) {
      const all = this.lists[type];
      if (!all.length) continue;
      seeds[type].forEach((sd, vi) => {
        const items = all.filter((_, i) => i % seeds[type].length === vi);
        if (!items.length) return;
        const bare = type === 'broadleaf' && SE.bareBroadleaf;
        const hi = builders[type](sd, false, false, bare), lo = builders[type](sd, false, true, bare);
        this.geometries.push(hi.trunk, hi.foliage, lo.trunk, lo.foliage);
        const trunkM = type === 'palm' ? palmBark : barkMat;
        if (bare) this._lodGroup(items, [[hi.trunk, trunkM]], [[lo.trunk, trunkM]], 0.3, 'tree');
        else this._lodGroup(items, [[hi.trunk, trunkM], [hi.foliage, mats[type]]], [[lo.trunk, trunkM], [lo.foliage, mats[type]]], 0.3, 'tree');
      });
    }
    const bush = bushGeo(9), fern = fernGeo(4);
    this.geometries.push(bush, fern);
    if (this.lists.bush.length) this._lodGroup(this.lists.bush, [[bush, mats.bush]], null, 0.3, 'small');
    if (this.lists.fern.length) this._lodGroup(this.lists.fern, [[fern, mats.fern]], null, 0.25, 'small');
    const mossy = stage.id === 'forest' || stage.id === 'stream' || !!SE.snow;
    const mossCol = SE.snow ? '#f1f4f7' : P.grassA;
    for (let v = 0; v < 3; v++) {
      const items = this.lists.rock.filter((r) => r.variant === v);
      if (!items.length) continue;
      const g = rockGeo(100 + v * 13, mossy, mossCol, 3), gl = rockGeo(100 + v * 13, mossy, mossCol, 1);
      this.geometries.push(g, gl);
      this._lodGroup(items, [[g, rockMat]], [[gl, rockMat]], 0.15, 'rock');
    }
    this.lodCenter = new THREE.Vector2(1e9, 1e9);
  }

  _lodGroup(items, hiParts, loParts, colorVar, kind) {
    const q = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const color = new THREE.Color();
    const mats = [], cols = [];
    for (const it of items) {
      q.setFromAxisAngle(up, it.rot); sv.setScalar(it.scale); pv.set(it.x, it.y, it.z);
      mats.push(new THREE.Matrix4().compose(pv, q, sv));
      const v = hash2(it.x * 10 | 0, it.z * 10 | 0, 3);
      cols.push(new THREE.Color(Math.min(1, 1 + (v - 0.5) * colorVar * 2), Math.min(1, 1 + (v - 0.5) * colorVar * 1.5), Math.min(1, 1 + (0.5 - v) * colorVar)));
    }
    const make = (parts) => parts ? parts.map(([g, m]) => {
      const im = new THREE.InstancedMesh(g, m, items.length);
      im.frustumCulled = false; im.count = 0;
      im.setColorAt(0, color.set(1, 1, 1));
      this.scene.add(im); this.objects.push(im);
      return im;
    }) : [];
    this.groups.push({ items, mats, cols, hi: make(hiParts), lo: make(loParts), kind });
  }

  _updateLOD(cx, cz, far) {
    const NEAR = 60, SMALL = 70;
    for (const g of this.groups) {
      let nh = 0, nl = 0;
      const nearR = g.kind === 'small' ? SMALL : g.kind === 'rock' ? 45 : NEAR;
      const farR = g.kind === 'small' ? SMALL : far + 40;
      for (let i = 0; i < g.items.length; i++) {
        const it = g.items[i];
        const d = Math.hypot(it.x - cx, it.z - cz);
        if (d < nearR) { for (const m of g.hi) { m.setMatrixAt(nh, g.mats[i]); m.setColorAt(nh, g.cols[i]); } nh++; }
        else if (d < farR && g.lo.length) { for (const m of g.lo) { m.setMatrixAt(nl, g.mats[i]); m.setColorAt(nl, g.cols[i]); } nl++; }
      }
      for (const m of g.hi) { m.count = nh; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
      for (const m of g.lo) { m.count = nl; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    }
  }

  update(dt, time, camera, far) {
    this.uniforms.uTime.value = time;
    const cx = camera.getWorldPosition(this._tmp || (this._tmp = new THREE.Vector3())).x, cz = this._tmp.z;
    if (Math.hypot(cx - this.lodCenter.x, cz - this.lodCenter.y) > 8) { this.lodCenter.set(cx, cz); this._updateLOD(cx, cz, far); }
  }

  dispose() {
    for (const o of this.objects) this.scene.remove(o), o.dispose?.();
    this.geometries?.forEach((g) => g.dispose());
    this.materials?.forEach((m) => m.dispose());
  }
}

// ---------------- 草（プレイヤーの周囲だけを描画し、移動に応じて再配置） ----------------
function grassClumpGeo(blades = 5, height = 0.55) {
  const rnd = mulberry32(42);
  const parts = [];
  const segs = 2;
  for (let b = 0; b < blades; b++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.32;
    const ox = Math.cos(a) * r, oz = Math.sin(a) * r;
    const h = height * (0.55 + rnd() * 0.7), w = 0.018 + rnd() * 0.02;
    const bend = (0.15 + rnd() * 0.35) * h, dir = rnd() * Math.PI * 2;
    const pos = [], col = [], nor = [], idx = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, ww = w * (1 - t * 0.92);
      const off = bend * t * t;
      const cxp = ox + Math.cos(dir) * off, czp = oz + Math.sin(dir) * off;
      const px = -Math.sin(dir) * ww, pz = Math.cos(dir) * ww;
      pos.push(cxp - px, t * h, czp - pz, cxp + px, t * h, czp + pz);
      const c = 0.35 + 0.65 * t;
      col.push(c, c, c, c, c, c);
      nor.push(0, 1, 0, 0, 1, 0);
    }
    for (let i = 0; i < segs; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0), 2));
    g.setIndex(idx);
    parts.push(g);
  }
  return mergeGeometries(parts);
}

function flowerGeo() {
  const rnd = mulberry32(8);
  const parts = [];
  for (let f = 0; f < 3; f++) {
    const x = (rnd() - 0.5) * 0.3, z = (rnd() - 0.5) * 0.3, h = 0.28 + rnd() * 0.2;
    const stem = new THREE.CylinderGeometry(0.008, 0.01, h, 3, 1, true);
    stem.translate(x, h / 2, z);
    setColor(stem, 0.25, 0.45, 0.2);
    parts.push(stem);
    const head = new THREE.CircleGeometry(0.055 + rnd() * 0.02, 6);
    head.rotateX(-Math.PI / 2 + (rnd() - 0.5) * 0.5);
    head.translate(x, h, z);
    setColor(head, 1, 1, 1);
    parts.push(head);
    const head2 = head.clone(); head2.rotateY(0.5); head2.translate(0, -0.005, 0);
    parts.push(head2);
  }
  const g = mergeGeometries(parts);
  // 茎は色を固定するため、白い頂点だけインスタンスカラーの影響を受けるよう uv.x に印を付ける
  const c = g.attributes.color, uv = g.attributes.uv;
  for (let i = 0; i < c.count; i++) uv.setX(i, c.getX(i) > 0.9 ? 1 : 0);
  return g;
}

export class GrassField {
  constructor(scene, recipe, terrain, stage, quality) {
    this.scene = scene; this.recipe = recipe; this.terrain = terrain;
    this.count = quality.grass;
    this.radius = 34;
    this.cellSize = Math.sqrt((Math.PI * this.radius * this.radius) / this.count);
    this.center = new THREE.Vector2(1e9, 1e9);
    this.uniforms = { uTime: { value: 0 }, uWind: { value: stage.id === 'grassland' ? 1.5 : stage.id === 'coast' ? 1.2 : 0.8 }, uPlayer: { value: new THREE.Vector3() } };
    // 2m間隔の密度マップを事前計算
    const G = 190, N = G + 1;
    this.dens = new Float32Array(N * N); this.flow = new Float32Array(N * N);
    for (let iz = 0; iz < N; iz++) for (let ix = 0; ix < N; ix++) {
      const x = -190 + ix * 2, z = -190 + iz * 2;
      const h = terrain.heightAt(x, z);
      const v = recipe.vegetation(x, z, h, 0);
      let d = v.grass;
      const pe = recipe.paths.edgeDist(x, z);
      d *= smoothstep(-0.6, 0.8, pe) * 0.85 + (pe < 0 ? 0.08 : 0.15);
      d *= 1 - recipe.sandWeight(x, z);
      const wl = recipe.waterLevelAt(x, z);
      if (wl > h - 0.15) d = 0;
      if (terrain.onBridge(x, z, 1.2)) d = 0;
      d *= 1 - smoothstep(0.6, 1.0, terrain.slopeAt(x, z));
      d *= 1 - recipe.rockiness(x, z) * 0.7;
      this.dens[ix + iz * N] = clamp(d * (stage.season?.grassDensity || 1), 0, 1);
      this.flow[ix + iz * N] = recipe.flowerField(x, z);
    }
    this.N = N;
    const [c0, c1] = stage.grassColor;
    const geo = grassClumpGeo(stage.id === 'grassland' ? 10 : 7, (stage.id === 'grassland' ? 0.5 : 0.4) * (stage.season?.grassHeight || 1));
    const mat = new THREE.MeshLambertMaterial({ color: '#ffffff', vertexColors: true, side: THREE.DoubleSide });
    const base = new THREE.Color(c0), tip = new THREE.Color(c1);
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.uniforms, { cBase: { value: base }, cTip: { value: tip } });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind; uniform vec3 uPlayer;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
          float hh = position.y;
          float gust = sin(uTime * 0.6 + ip.x * 0.04 + ip.z * 0.03) * 0.5 + 0.5;
          float sw = sin(uTime * 2.1 + ip.x * 0.45 + ip.z * 0.3) * (0.6 + gust * 0.8);
          transformed.x += sw * hh * hh * 0.35 * uWind;
          transformed.z += sw * hh * hh * 0.18 * uWind;
          vec2 away = ip.xz - uPlayer.xz; float dd = length(away);
          float push = (1.0 - smoothstep(0.6, 1.8, dd)) * hh * 0.9;
          transformed.xz += normalize(away + 0.001) * push * vec2(1.0) ;
          transformed.y -= push * 0.35;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 cBase; uniform vec3 cTip;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          diffuseColor.rgb = mix(cBase * 0.72, cTip * 0.88, vColor.r) * (vColor.r * 0.22 + 0.78);
          #ifdef USE_INSTANCING_COLOR
          #endif`);
    };
    mat.customProgramCacheKey = () => 'grass' + stage.id;
    this.mesh = new THREE.InstancedMesh(geo, mat, this.count);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
    this.geo = geo; this.mat = mat;
    // 花
    this.flowerMax = stage.season?.snow ? 0 : stage.id === 'grassland' ? Math.round(this.count * 0.28) : stage.id === 'forest' ? 0 : Math.round(this.count * 0.04);
    if (this.flowerMax > 0) {
      const fg = flowerGeo();
      const fm = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
      fm.onBeforeCompile = (sh) => {
        sh.uniforms.uTime = this.uniforms.uTime; sh.uniforms.uWind = this.uniforms.uWind;
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind; varying float vHead;')
          .replace('#include <begin_vertex>', `#include <begin_vertex>
            vHead = uv.x;
            vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
            float sw = sin(uTime * 2.0 + ip.x * 0.5 + ip.z * 0.3);
            transformed.x += sw * position.y * position.y * 0.5 * uWind;`);
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vHead;')
          .replace('#include <color_fragment>', `#include <color_fragment>
            #ifdef USE_INSTANCING_COLOR
            diffuseColor.rgb = mix(vec3(0.25, 0.42, 0.18), vColor.rgb, vHead);
            #endif`);
      };
      fm.customProgramCacheKey = () => 'flower';
      this.flowers = new THREE.InstancedMesh(fg, fm, this.flowerMax);
      this.flowers.setColorAt(0, new THREE.Color(1, 1, 1));
      this.flowers.frustumCulled = false; this.flowers.count = 0;
      scene.add(this.flowers);
      this.fgeo = fg; this.fmat = fm;
      this.flowerColors = stage.id === 'grassland'
        ? ['#f4d03f', '#ffffff', '#e8a6c8', '#b39ddb', '#f6b26b', '#ffffff', '#e57373']
        : ['#ffffff', '#f4d03f', '#b39ddb'];
    }
  }

  densAt(x, z, arr = this.dens) {
    const fx = clamp((x + 190) / 2, 0, this.N - 1.001), fz = clamp((z + 190) / 2, 0, this.N - 1.001);
    const ix = fx | 0, iz = fz | 0, u = fx - ix, v = fz - iz, N = this.N;
    const a = arr[ix + iz * N], b = arr[ix + 1 + iz * N], c = arr[ix + (iz + 1) * N], d = arr[ix + 1 + (iz + 1) * N];
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  }

  // アイテムの周りは草を生やさない（埋もれないように）
  setExclusions(points) {
    this.excl = new Set();
    for (const p of points) for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) this.excl.add(`${Math.round(p.x) + dx},${Math.round(p.z) + dz}`);
    this.center.set(1e9, 1e9);
  }

  _rebuild(px, pz) {
    const cs = this.cellSize, R = this.radius;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const col = new THREE.Color();
    let n = 0, nf = 0;
    const gx0 = Math.floor((px - R) / cs), gx1 = Math.floor((px + R) / cs);
    const gz0 = Math.floor((pz - R) / cs), gz1 = Math.floor((pz + R) / cs);
    for (let gx = gx0; gx <= gx1; gx++) for (let gz = gz0; gz <= gz1; gz++) {
      const h1 = hash2(gx, gz, 11), h2 = hash2(gx, gz, 23), h3 = hash2(gx, gz, 37);
      const x = (gx + h1) * cs, z = (gz + h2) * cs;
      const dd = Math.hypot(x - px, z - pz);
      if (dd > R) continue;
      let d = this.densAt(x, z);
      if (this.excl && this.excl.has(`${Math.round(x)},${Math.round(z)}`)) d = 0;
      if (h3 > d) {
        // 花
        if (this.flowers && nf < this.flowerMax) {
          const f = this.densAt(x, z, this.flow);
          const base = this.flowers && this.flowerColors.length > 3 ? 0.03 : 0.01;
          if (hash2(gx, gz, 51) < f * 0.9 + base * d * 3) this._putFlower(nf++, x, z, gx, gz, m, q, s, p, up, col);
        }
        continue;
      }
      if (n >= this.count) continue;
      const y = this.terrain.heightAt(x, z);
      const edgeFade = 1 - smoothstep(R * 0.75, R, dd);
      q.setFromAxisAngle(up, h1 * 6.28);
      const sc = (0.7 + h2 * 0.6) * (0.35 + 0.65 * edgeFade) * (0.6 + 0.4 * d);
      s.set(sc, sc * (0.8 + h3 * 0.5), sc); p.set(x, y - 0.03, z);
      m.compose(p, q, s);
      this.mesh.setMatrixAt(n++, m);
      if (this.flowers && nf < this.flowerMax) {
        const f = this.densAt(x, z, this.flow);
        if (hash2(gx, gz, 51) < f * 0.75) this._putFlower(nf++, x + 0.2, z + 0.15, gx, gz, m, q, s, p, up, col);
      }
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.flowers) {
      this.flowers.count = nf;
      this.flowers.instanceMatrix.needsUpdate = true;
      if (this.flowers.instanceColor) this.flowers.instanceColor.needsUpdate = true;
    }
  }

  _putFlower(i, x, z, gx, gz, m, q, s, p, up, col) {
    const y = this.terrain.heightAt(x, z);
    q.setFromAxisAngle(up, hash2(gx, gz, 61) * 6.28);
    const sc = 0.8 + hash2(gx, gz, 71) * 0.6;
    s.setScalar(sc); p.set(x, y - 0.02, z);
    m.compose(p, q, s);
    this.flowers.setMatrixAt(i, m);
    col.set(this.flowerColors[(hash2(gx, gz, 81) * this.flowerColors.length) | 0]);
    this.flowers.setColorAt(i, col);
  }

  update(dt, time, playerPos) {
    this.uniforms.uTime.value = time;
    this.uniforms.uPlayer.value.copy(playerPos);
    if (Math.hypot(playerPos.x - this.center.x, playerPos.z - this.center.y) > 3.5) {
      this.center.set(playerPos.x, playerPos.z);
      this._rebuild(playerPos.x, playerPos.z);
    }
  }

  dispose() {
    this.scene.remove(this.mesh); this.mesh.dispose(); this.geo.dispose(); this.mat.dispose();
    if (this.flowers) { this.scene.remove(this.flowers); this.flowers.dispose(); this.fgeo.dispose(); this.fmat.dispose(); }
  }
}
