// ============================================================
//  地形レシピ：ステージごとの地形・道・水・ランドマークを定義する
//  stages.js の terrain.recipe からここの関数が呼ばれる
// ============================================================
import { Simplex, smoothstep, clamp, lerp } from './noise.js?v=20261211-223232';
import { smoothPath, PathSet } from './paths.js?v=20261211-223232';

const gauss = (x, z, cx, cz, s) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * s * s));
const g1 = (v, c, s) => Math.exp(-(((v - c) / s) ** 2));

function edgeRise(n, x, z, R = 168, k = 16, w = 22) {
  const d = Math.max(Math.abs(x), Math.abs(z));
  const t = d - (R - 18);
  if (t <= 0) return 0;
  return (t / w) ** 2 * k * (0.75 + 0.5 * (n.noise(x / 45, z / 45) * 0.5 + 0.5));
}

// 道の上を平らにならす（横断方向に水平になるよう中心線の高さに寄せる）
function withPaths(baseFn, paths) {
  return (x, z) => {
    const h0 = baseFn(x, z);
    const r = paths.nearest(x, z);
    if (!r.path) return h0;
    const hw = r.path.width * 0.5;
    const w = smoothstep(hw + 4.5, hw - 0.2, r.d);
    if (w <= 0) return h0;
    const hc = baseFn(r.px, r.pz);
    return lerp(h0, hc - 0.05, w * 0.92);
  };
}

function flatten(h, x, z, cx, cz, r, target, soft = 8) {
  const d = Math.hypot(x - cx, z - cz);
  const w = smoothstep(r + soft, r, d);
  return lerp(h, target, w);
}

function makePaths(list) {
  return list.map((p) => ({ ...p, pts: smoothPath(p.ctrl, !!p.closed, 2.0) }));
}

// ------------------------------------------------------------
// Stage 01：森林
// ------------------------------------------------------------
function forest(def) {
  const n = new Simplex(def.seed);
  const L = {
    start: [2, 146], bigTree: [-110, 61], viewpoint: [106, -123], pond: [24, 49],
    ravine: [-27, -58], mossyRock: [60, -20], oldStump: [-78, -55],
  };
  const pathList = makePaths([
    { ctrl: [[-6, 120], [-40, 95], [-70, 42], [-82, -18], [-58, -80], [-5, -112], [52, -98], [86, -42], [78, 22], [48, 80], [18, 112]], closed: true, width: 3.4, main: true },
    { ctrl: [[2, 152], [-1, 136], [-6, 120]], width: 3.4, main: true },
    { ctrl: [[52, -98], [74, -112], [92, -120], [104, -123]], width: 2.4 },
    { ctrl: [[-70, 42], [-88, 50], [-102, 58]], width: 2.4 },
    { ctrl: [[-82, -18], [-45, -12], [-5, 0], [40, 8], [78, 22]], width: 2.8 },
    { ctrl: [[-5, 0], [8, 22], [17, 38]], width: 2.2 },
    { ctrl: [[-58, -80], [-42, -66], [-30, -60]], width: 1.7 },
  ]);
  const paths = new PathSet(pathList);
  const base = (x, z) =>
    6.5 * n.fbm(x / 120, z / 120, 4) + 2.2 * n.fbm(x / 34 + 7, z / 34 - 3, 3) +
    23 * gauss(x, z, L.viewpoint[0], L.viewpoint[1], 34) + 7 * gauss(x, z, -125, -35, 40) +
    5 * gauss(x, z, 120, 60, 35) - 4 * gauss(x, z, L.ravine[0], L.ravine[1], 16) + edgeRise(n, x, z);
  const pathed = withPaths(base, paths);
  const pondLevel = base(L.pond[0], L.pond[1]) - 0.5;
  const vpTop = base(L.viewpoint[0], L.viewpoint[1]);
  const btTop = base(L.bigTree[0], L.bigTree[1]);
  const height = (x, z) => {
    let h = pathed(x, z);
    h = flatten(h, x, z, L.viewpoint[0], L.viewpoint[1], 9, vpTop, 10);
    h = flatten(h, x, z, L.bigTree[0], L.bigTree[1], 11, btTop, 8);
    const d = Math.hypot(x - L.pond[0], z - L.pond[1]);
    if (d < 20) {
      const r = 11.5;
      const bed = pondLevel - 1.5 * Math.max(0, 1 - (d / r) ** 2) - 0.25;
      const bank = lerp(pondLevel + 0.3, h, smoothstep(r, 20, d));
      h = d < r ? bed : bank;
    }
    return h;
  };
  return {
    height, paths, pathList, landmarks: L,
    start: { x: L.start[0], z: L.start[1], yaw: 0 },
    waterLevelAt: (x, z) => (Math.hypot(x - L.pond[0], z - L.pond[1]) < 13 ? pondLevel : -Infinity),
    water: [{ type: 'pond', x: L.pond[0], z: L.pond[1], r: 12.5, level: pondLevel }],
    clearings: [
      { x: L.viewpoint[0], z: L.viewpoint[1], r: 22 }, { x: L.bigTree[0], z: L.bigTree[1], r: 14 },
      { x: L.pond[0], z: L.pond[1], r: 16 }, { x: L.start[0], z: L.start[1], r: 8 },
    ],
    viewpoints: [{ x: L.viewpoint[0], z: L.viewpoint[1], name: '森の見晴らし台' }],
    sandWeight: () => 0,
    rockiness: (x, z) => smoothstep(0.35, 0.7, n.noise(x / 22, z / 22)),
    vegetation(x, z, h, slope) {
      const hi = smoothstep(4, 16, h);
      const rav = gauss(x, z, L.ravine[0], L.ravine[1], 20);
      return {
        tree: 0.78, types: { broadleaf: 0.6 - hi * 0.35, conifer: 0.4 + hi * 0.35 },
        bush: 0.28, fern: 0.35 + rav * 0.6, rock: 0.05 + rav * 0.08, grass: 0.45,
      };
    },
    flowerField: () => 0,
    props: [{ type: 'bigTree', x: L.bigTree[0] - 2, z: L.bigTree[1] - 3 }, { type: 'bench', x: L.viewpoint[0] - 3, z: L.viewpoint[1] + 4, rot: 2.4 }],
    surfaceDefault: 'leaves',
    audio: { type: 'forest' },
  };
}

// ------------------------------------------------------------
// Stage 02：渓流
// ------------------------------------------------------------
function stream(def) {
  const n = new Simplex(def.seed);
  const FALLZ = -60;
  const rx = (z) => 24 * Math.sin(z / 46) + 9 * Math.sin(z / 17 + 1.0);
  const lvlU = (z) => 15 + (FALLZ - z) * 0.022;
  const lvlL = (z) => 7 - (z - FALLZ) * 0.022;
  const level = (z) => (z < FALLZ ? lvlU(z) : lvlL(z));
  const hw = (z) => 5.2 + 1.6 * Math.sin(z / 23) + 7 * g1(z, FALLZ + 9, 9) + 2.5 * g1(z, 55, 10);
  const depthAt = (z) => 1.45 + 1.7 * g1(z, FALLZ + 9, 9) - 1.0 * g1(z, 55, 9);
  const off = (z) => hw(z) + 7.5 + 22 * g1(z, FALLZ, 24);
  const BZ = -130; // 上流の橋の位置

  const eastCtrl = [];
  for (let z = 176; z >= -178; z -= 9) eastCtrl.push([rx(z) + off(z), z]);
  const westCtrl = [];
  for (let z = 150; z >= -30; z -= 9) westCtrl.push([rx(z) - (hw(z) + 7), z]);
  const vp = [rx(-67) + hw(-67) + 4.5, -67];
  const L = {
    start: [rx(164) + off(164), 164], waterfall: [rx(FALLZ), FALLZ], fallLedge: [rx(-55) + hw(-55) + 1.2, -55],
    viewpoint: vp, ford: [rx(55), 55], boulders: [rx(110) - 26, 110], upperPool: [rx(-120), -120],
    eastRidge: [rx(20) + 48, 20], westGlade: [rx(-10) - 34, -10],
  };
  const pathList = makePaths([
    { ctrl: eastCtrl, width: 3.0, main: true },
    { ctrl: westCtrl, width: 2.5 },
    { ctrl: [[rx(55) + off(55), 55], [rx(55), 56], [rx(55) - hw(55) - 7, 55]], width: 2.4 },
    { ctrl: [[rx(-86) + off(-86), -86], [rx(-80) + 18, -78], [vp[0] + 2, vp[1] - 2]], width: 2.2 },
    { ctrl: [[rx(20) + off(20), 20], [rx(22) + 30, 24], [L.eastRidge[0] - 2, L.eastRidge[1]]], width: 1.8 },
    // 上流の橋の西岸から、下流の西側の道へつながる小道
    { ctrl: [[rx(BZ) - hw(BZ) - 5, BZ], [rx(-110) - 24, -108], [rx(-85) - 34, -85], [rx(-60) - 40, -60], [rx(-40) - 26, -40], [rx(-30) - (hw(-30) + 7), -30]], width: 2.4 },
  ]);
  const paths = new PathSet(pathList);

  const base = (x, z) => {
    const r = rx(z), d = Math.abs(x - r), w = hw(z);
    const blend = lerp(1.0, 26, smoothstep(w + 1, w + 26, d));
    const s = smoothstep(FALLZ - blend, FALLZ + blend, z);
    const ref = lerp(lvlU(z), lvlL(z), s);
    if (d < w) {
      const t = d / w;
      return ref - depthAt(z) * Math.pow(Math.max(0, 1 - t * t), 0.7) + 0.08 * n.noise(x / 3, z / 3);
    }
    const bankT = smoothstep(w, w + 1.2, d);
    let h = ref + 0.2 * bankT + Math.max(0, d - w) * 0.1;
    h += Math.max(0, d - w - 6) * 0.06 + (Math.max(0, d - 40) / 30) ** 2 * 14;
    h += 1.4 * n.fbm(x / 26, z / 26, 3) * smoothstep(w, w + 12, d);
    h += 0.35 * n.noise(x / 4, z / 4) * smoothstep(w, w + 4, d) * (1 - smoothstep(w + 6, w + 14, d));
    const ez = Math.abs(z) - 150;
    if (ez > 0) h += (ez / 22) ** 2 * 14 * smoothstep(w + 4, w + 24, d);
    const ex = Math.abs(x) - 168;
    if (ex > 0) h += (ex / 20) ** 2 * 12;
    return h;
  };
  const pathed = withPaths(base, paths);
  const vpTop = base(vp[0], vp[1]);
  const height = (x, z) => {
    const d = Math.abs(x - rx(z));
    // 川の中は道でならさない（浅瀬の横断路を除く）
    let h = d < hw(z) + 0.5 && Math.abs(z - 55) > 4 ? base(x, z) : pathed(x, z);
    if (Math.abs(z - 55) <= 4 && d < hw(z)) h = Math.min(h, level(z) - 0.35);
    h = flatten(h, x, z, vp[0], vp[1], 5, vpTop, 4);
    return h;
  };
  const inRiver = (x, z) => Math.abs(x - rx(z)) < hw(z) + 2.5;
  // 上流の木の橋：川の流れに直交させ、両端は岸の高さに合わせる
  const bridge = (() => {
    const dr = (rx(BZ + 0.5) - rx(BZ - 0.5));
    const tl = Math.hypot(dr, 1), px = 1 / tl, pz = -dr / tl; // 川に直交する向き（東向き）
    const cx = rx(BZ), cz = BZ, lv = level(BZ);
    const endAt = (sgn) => {
      for (let sd = hw(BZ) + 0.5; sd < hw(BZ) + 14; sd += 0.25) {
        const x = cx + px * sd * sgn, z = cz + pz * sd * sgn;
        if (height(x, z) >= lv + 0.55) return [x, z];
      }
      return [cx + px * (hw(BZ) + 6) * sgn, cz + pz * (hw(BZ) + 6) * sgn];
    };
    const [ax, az] = endAt(-1), [bx, bz] = endAt(1);
    return { ax, az, bx, bz, width: 4.0, y0: height(ax, az) + 0.15, y1: height(bx, bz) + 0.15, arch: 0.6, cx, cz };
  })();
  L.bridge = [bridge.cx, bridge.cz];
  const fallRocks = [];
  for (let i = 0; i < 9; i++) {
    const side = i % 2 ? 1 : -1;
    fallRocks.push({ type: 'boulder', x: rx(FALLZ) + side * (hw(FALLZ) + 0.5 + (i >> 1) * 2.1), z: FALLZ + 0.5 - (i % 3) * 1.4, s: 2.6 + (i % 3) * 0.7 });
  }
  return {
    height, paths, pathList, landmarks: L,
    start: { x: L.start[0], z: L.start[1], yaw: 0 },
    waterLevelAt: (x, z) => (inRiver(x, z) ? level(z) : -Infinity),
    water: [{ type: 'river', rx, hw, level, fallZ: FALLZ, z0: -200, z1: 200 }],
    river: { rx, hw, level, fallZ: FALLZ },
    clearings: [{ x: vp[0], z: vp[1], r: 9 }, { x: L.start[0], z: L.start[1], r: 6 }, { x: bridge.ax, z: bridge.az, r: 7 }, { x: bridge.bx, z: bridge.bz, r: 7 }],
    bridges: [bridge],
    viewpoints: [{ x: vp[0], z: vp[1], name: '滝上の展望岩' }],
    sandWeight: (x, z) => { const d = Math.abs(x - rx(z)) - hw(z); return d > -0.5 && d < 3.2 ? 1 - smoothstep(1.5, 3.2, d) : 0; },
    rockiness: (x, z) => { const d = Math.abs(x - rx(z)) - hw(z); return Math.max(smoothstep(0.3, 0.65, n.noise(x / 14, z / 14)) * (d < 10 ? 1 : 0.4), g1(z, FALLZ, 7) * (d < 14 ? 1 : 0)); },
    vegetation(x, z, h, slope) {
      const d = Math.abs(x - rx(z)) - hw(z);
      const far = smoothstep(7, 14, d);
      return {
        tree: 0.62 * far, types: { broadleaf: 0.55, conifer: 0.45 },
        bush: 0.25 * smoothstep(3, 6, d), fern: 0.35 * smoothstep(2, 5, d), rock: d < 6 ? 0.22 : 0.04, grass: 0.6 * smoothstep(2.5, 5, d),
      };
    },
    flowerField: () => 0,
    props: [...fallRocks, { type: 'bridge', bridge }],
    surfaceDefault: 'grass',
    audio: { type: 'stream' },
  };
}

// ------------------------------------------------------------
// Stage 03：海岸
// ------------------------------------------------------------
function coast(def) {
  const n = new Simplex(def.seed);
  const HZ = -105;
  const shore = (z) => 46 + 13 * Math.sin(z / 55) + 5 * Math.sin(z / 19 + 2) + 66 * g1(z, HZ, 30);
  const headF = (z) => g1(z, HZ, 30);
  const L = {
    start: [shore(150) - 34, 150], lighthouse: [shore(HZ) - 18, HZ], tidepool: [shore(-64) - 4, -64],
    picnic: [shore(40) - 34, 40], dune: [shore(95) - 40, 95], pineGrove: [-60, 20], driftBeach: [shore(-10) - 8, -10],
    northRocks: [shore(-150) - 12, -150], cove: [shore(130) - 6, 130],
  };
  const trail = [];
  for (let z = 162; z >= -162; z -= 10) trail.push([shore(z) - 40 - 6 * headF(z), z]);
  const pathList = makePaths([
    { ctrl: trail, width: 3.0, main: true },
    { ctrl: [[shore(-92) - 41, -92], [shore(-98) - 30, -99], [L.lighthouse[0] - 6, L.lighthouse[1] + 3]], width: 2.4 },
    { ctrl: [[shore(48) - 40, 48], [L.picnic[0] + 2, L.picnic[1] - 1]], width: 2.2 },
    { ctrl: [[shore(10) - 40, 10], [-10, 14], [L.pineGrove[0] + 6, L.pineGrove[1]]], width: 2.0 },
  ]);
  const paths = new PathSet(pathList);
  const tidePools = [[0, -64, 4.2], [3, -70, 3.0], [-2, -58, 2.6], [1, -146, 3.4]];
  const base = (x, z) => {
    const sh = shore(z);
    const dx = sh - x;
    let h;
    if (dx >= 0) {
      const hf = headF(z);
      h = Math.min(dx, 40) * 0.062;
      h += 2.6 * smoothstep(26, 52, dx) * (0.65 + 0.35 * n.noise(x / 18, z / 18)) * (1 - hf);
      h += Math.max(0, dx - 60) * 0.05 + 4.5 * n.fbm(x / 70, z / 70, 3) * smoothstep(50, 100, dx);
      h += hf * (13.5 * smoothstep(3, 17, dx) + 2.2 * n.ridge(x / 14, z / 14, 3) * smoothstep(2, 10, dx));
      h += 0.12 * n.noise(x / 5, z / 5);
    } else {
      h = Math.max(-9, dx * 0.095) + 0.15 * n.noise(x / 9, z / 9);
    }
    const wx = -150 - x;
    if (wx > 0) h += (wx / 22) ** 2 * 16;
    const ez = Math.abs(z) - 152;
    if (ez > 0) h += (ez / 20) ** 2 * 15 * smoothstep(-30, 12, dx) * (0.8 + 0.4 * n.noise(x / 20, z / 20));
    return h;
  };
  const pathed = withPaths(base, paths);
  const lhTop = base(L.lighthouse[0], L.lighthouse[1]);
  const height = (x, z) => {
    let h = shore(z) - x > 20 ? pathed(x, z) : base(x, z);
    h = flatten(h, x, z, L.lighthouse[0], L.lighthouse[1], 7, lhTop, 5);
    for (const [ox, oz, r] of tidePools) {
      const cx = shore(oz) - 4 + ox, d = Math.hypot(x - cx, z - oz);
      if (d < r) h = Math.min(h, -0.45 * (1 - (d / r) ** 2) + 0.05);
    }
    return h;
  };
  const tpRocks = [];
  tidePools.forEach(([ox, oz, r], i) => {
    const cx = shore(oz) - 4 + ox;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + i;
      tpRocks.push({ type: 'boulder', x: cx + Math.cos(a) * (r + 0.6), z: oz + Math.sin(a) * (r + 0.6), s: 0.9 + ((k * 7 + i) % 5) * 0.25 });
    }
  });
  return {
    height, paths, pathList, landmarks: L,
    start: { x: L.start[0], z: L.start[1], yaw: 0 },
    waterLevelAt: () => 0,
    water: [{ type: 'sea', level: 0 }],
    shore, seaLevel: 0,
    clearings: [{ x: L.lighthouse[0], z: L.lighthouse[1], r: 12 }, { x: L.picnic[0], z: L.picnic[1], r: 9 }, { x: L.start[0], z: L.start[1], r: 6 }],
    viewpoints: [{ x: L.lighthouse[0] + 6, z: L.lighthouse[1], name: '岬の灯台' }],
    sandWeight: (x, z) => { const dx = shore(z) - x; return smoothstep(38, 25, dx) * (1 - headF(z) * smoothstep(3, 9, dx)); },
    rockiness: (x, z) => { const dx = shore(z) - x; return Math.max(headF(z) * smoothstep(2, 7, dx), smoothstep(150, 162, Math.abs(z))); },
    vegetation(x, z, h) {
      const dx = shore(z) - x;
      const inland = smoothstep(52, 75, dx);
      const hf = headF(z);
      return {
        tree: 0.55 * inland + (dx > 14 && dx < 34 ? 0.035 : 0), types: dx < 40 ? { palm: 1 } : { pine: 0.75, broadleaf: 0.25 },
        bush: 0.18 * smoothstep(30, 45, dx) + hf * 0.1, fern: 0.05 * inland, rock: hf * smoothstep(3, 8, dx) * 0.35 + 0.01, grass: smoothstep(30, 44, dx) * 0.8,
      };
    },
    flowerField: () => 0,
    props: [{ type: 'lighthouse', x: L.lighthouse[0], z: L.lighthouse[1] }, { type: 'bench', x: L.picnic[0], z: L.picnic[1], rot: -1.4 }, ...tpRocks],
    surfaceDefault: 'grass',
    audio: { type: 'coast' },
  };
}

// ------------------------------------------------------------
// Stage 04：草原
// ------------------------------------------------------------
function grassland(def) {
  const n = new Simplex(def.seed);
  const L = {
    start: [0, 140], hilltop: [-60, -74], barn: [100, 78], field: [70, 104], flowerField: [34, -34],
    copse: [-110, 40], pondHollow: [-20, 60], eastKnoll: [130, -60], sunflowerHill: [-120, -120],
  };
  const pathList = makePaths([
    { ctrl: [[0, 140], [18, 112], [58, 88], [88, 82], [122, 30], [104, -46], [44, -92], [-20, -112], [-88, -24], [-82, 60], [-40, 118]], closed: true, width: 3.6, main: true, kind: 'track' },
    { ctrl: [[-20, -112], [-40, -96], [-55, -80]], width: 2.2 },
    { ctrl: [[-88, -24], [-30, -10], [20, -20], [44, -34]], width: 2.2 },
  ]);
  const paths = new PathSet(pathList);
  const base = (x, z) =>
    9 * n.fbm(x / 160, z / 160, 4) + 4 * n.fbm(x / 55 + 3, z / 55, 3) + 0.7 * n.fbm(x / 16, z / 16, 2) +
    18 * gauss(x, z, L.hilltop[0], L.hilltop[1], 40) + 7 * gauss(x, z, L.eastKnoll[0], L.eastKnoll[1], 26) +
    9 * gauss(x, z, L.sunflowerHill[0], L.sunflowerHill[1], 22) + edgeRise(n, x, z, 168, 20, 28);
  const pathed = withPaths(base, paths);
  const barnH = base(L.barn[0], L.barn[1]), fieldH = base(L.field[0], L.field[1]);
  const hillH = base(L.hilltop[0], L.hilltop[1]);
  const height = (x, z) => {
    let h = pathed(x, z);
    h = flatten(h, x, z, L.barn[0], L.barn[1], 14, barnH, 10);
    h = flatten(h, x, z, L.field[0], L.field[1], 13, fieldH, 8);
    h = flatten(h, x, z, L.hilltop[0], L.hilltop[1], 7, hillH, 9);
    return h;
  };
  const flowerField = (x, z) => {
    const m = n.fbm(x / 70 + 40, z / 70 - 20, 3);
    return clamp(smoothstep(0.18, 0.42, m) + 1.2 * gauss(x, z, L.flowerField[0], L.flowerField[1], 24), 0, 1);
  };
  // 柵：農場まわり
  const fence = [];
  const fpts = [[60, 60], [80, 58], [120, 60], [132, 92], [124, 122], [90, 126], [62, 122]];
  for (let i = 0; i < fpts.length - 1; i++) fence.push({ type: 'fence', a: fpts[i], b: fpts[i + 1] });
  return {
    height, paths, pathList, landmarks: L,
    start: { x: L.start[0], z: L.start[1], yaw: 0.35 },
    waterLevelAt: () => -Infinity,
    water: [],
    clearings: [{ x: L.barn[0], z: L.barn[1], r: 16 }, { x: L.field[0], z: L.field[1], r: 14 }, { x: L.hilltop[0], z: L.hilltop[1], r: 10 }, { x: L.start[0], z: L.start[1], r: 8 }],
    viewpoints: [{ x: L.hilltop[0], z: L.hilltop[1], name: '一本木の丘' }],
    sandWeight: () => 0,
    rockiness: (x, z) => smoothstep(0.55, 0.8, n.noise(x / 30, z / 30)) * 0.5,
    vegetation(x, z) {
      const copse = smoothstep(0.42, 0.6, n.fbm(x / 90 - 9, z / 90 + 4, 3)) + gauss(x, z, L.copse[0], L.copse[1], 22);
      return { tree: 0.012 + 0.5 * clamp(copse, 0, 1), types: { broadleaf: 0.85, conifer: 0.15 }, bush: 0.05 + copse * 0.2, fern: 0, rock: 0.012, grass: 1.0 };
    },
    flowerField,
    props: [
      { type: 'barn', x: L.barn[0] + 4, z: L.barn[1] - 2, rot: -0.3 },
      { type: 'loneTree', x: L.hilltop[0] + 5, z: L.hilltop[1] - 3 },
      { type: 'hayBale', x: L.barn[0] - 10, z: L.barn[1] + 6 }, { type: 'hayBale', x: L.barn[0] - 13, z: L.barn[1] + 2, rot: 1 },
      { type: 'hayBale', x: L.barn[0] - 6, z: L.barn[1] + 11, rot: 2.2 },
      { type: 'field', x: L.field[0], z: L.field[1] },
      ...fence,
    ],
    surfaceDefault: 'grass',
    audio: { type: 'grassland' },
  };
}

export const RECIPES = { forest, stream, coast, grassland };
