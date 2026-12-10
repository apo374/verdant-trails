// 道（ポリライン）の生成と最近傍検索

// Catmull-Rom で制御点を補間し、ほぼ等間隔の点列にする
export function smoothPath(ctrl, closed = false, step = 2.0) {
  const pts = [];
  const n = ctrl.length;
  const get = (i) => {
    if (closed) return ctrl[((i % n) + n) % n];
    return ctrl[Math.max(0, Math.min(n - 1, i))];
  };
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const k = Math.max(2, Math.ceil(len / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      pts.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  if (!closed) pts.push([ctrl[n - 1][0], ctrl[n - 1][1]]);
  else pts.push([pts[0][0], pts[0][1]]);
  return pts;
}

export class PathSet {
  constructor(paths, cell = 10) {
    // paths: [{ pts:[[x,z]...], width, main, kind }]
    this.paths = paths;
    this.cell = cell;
    this.grid = new Map();
    this.segs = [];
    paths.forEach((p, pi) => {
      for (let i = 0; i < p.pts.length - 1; i++) {
        const a = p.pts[i], b = p.pts[i + 1];
        const si = this.segs.length;
        this.segs.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], pi });
        const reach = p.width * 0.5 + 26;
        const x0 = Math.floor((Math.min(a[0], b[0]) - reach) / cell), x1 = Math.floor((Math.max(a[0], b[0]) + reach) / cell);
        const z0 = Math.floor((Math.min(a[1], b[1]) - reach) / cell), z1 = Math.floor((Math.max(a[1], b[1]) + reach) / cell);
        for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
          const key = gx * 10007 + gz;
          let arr = this.grid.get(key);
          if (!arr) { arr = []; this.grid.set(key, arr); }
          arr.push(si);
        }
      }
    });
  }
  // 最近傍の道（約26m以内）。見つからなければ d=Infinity
  nearest(x, z, filter = null) {
    const key = Math.floor(x / this.cell) * 10007 + Math.floor(z / this.cell);
    const arr = this.grid.get(key);
    const res = { d: Infinity, px: 0, pz: 0, path: null, edge: Infinity };
    if (!arr) return res;
    for (const si of arr) {
      const s = this.segs[si];
      const p = this.paths[s.pi];
      if (filter && !filter(p)) continue;
      const dx = s.bx - s.ax, dz = s.bz - s.az;
      const l2 = dx * dx + dz * dz || 1e-6;
      let t = ((x - s.ax) * dx + (z - s.az) * dz) / l2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = s.ax + dx * t, pz = s.az + dz * t;
      const d = Math.hypot(x - px, z - pz);
      const edge = d - p.width * 0.5; // 道の縁からの距離
      if (edge < res.edge) { res.edge = edge; res.d = d; res.px = px; res.pz = pz; res.path = p; }
    }
    return res;
  }
  // 道の縁からの距離（遠い場合は大きな値）
  edgeDist(x, z) {
    const r = this.nearest(x, z);
    return r.path ? r.edge : 99;
  }
}
