// ============================================================
//  一人称視点の馬：首・頭部・耳・たてがみ・馬具の手続き的モデルとアニメーション
//  座標系：騎乗者の目の位置が原点、-Z が前方
// ============================================================
import * as THREE from '../../vendor/three.module.js?v=20261211-223232';
import { hairTexture, maneTexture, softDotTexture } from '../world/textures.js?v=20261211-223232';
import { clamp, lerp, smoothstep } from '../world/noise.js?v=20261211-223232';

const COAT = new THREE.Color('#8a4a26');
const DARK = new THREE.Color('#2b1a12');
const WHITE = new THREE.Color('#efe8dc');

// 首の断面（中心線の点、半幅、上方向、下方向）
const NECK = [
  { p: [0, -1.06, -0.42], w: 0.33, u: 0.28, d: 0.46 },
  { p: [0, -0.95, -0.86], w: 0.25, u: 0.25, d: 0.40 },
  { p: [0, -0.83, -1.22], w: 0.19, u: 0.215, d: 0.31 },
  { p: [0, -0.755, -1.46], w: 0.15, u: 0.175, d: 0.23 },
  { p: [0, -0.725, -1.585], w: 0.115, u: 0.12, d: 0.15 },
];
// 頭部：項（うなじ）から鼻先へ、斜め下前方へ伸びる。u=顔の前面側、d=顎・喉側
const HEAD_DIR = [0, -0.8, -0.6];
const HEAD = [
  [0.0, 0.098, 0.07, 0.11], [0.07, 0.122, 0.075, 0.19], [0.17, 0.112, 0.07, 0.165], [0.29, 0.088, 0.06, 0.105],
  [0.41, 0.076, 0.056, 0.085], [0.5, 0.083, 0.06, 0.082], [0.565, 0.066, 0.05, 0.06], [0.6, 0.022, 0.018, 0.02],
].map(([s, w, u, d]) => ({ p: [0, -0.70 + HEAD_DIR[1] * s, -1.575 + HEAD_DIR[2] * s], w, u, d }));

function sweep(sections, rings = 70, radial = 30, colorFn, shape = null) {
  const curve = new THREE.CatmullRomCurve3(sections.map((s) => new THREE.Vector3(...s.p)), false, 'centripetal');
  const n = sections.length - 1;
  const interp = (key, t) => {
    const f = t * n, i = Math.min(n - 1, Math.floor(f)), u = f - i;
    const a = sections[Math.max(0, i - 1)][key], b = sections[i][key], c = sections[i + 1][key], d = sections[Math.min(n, i + 2)][key];
    // Catmull-Rom で寸法も滑らかに
    return 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
  };
  const pos = [], uv = [], col = [], idx = [];
  const X = new THREE.Vector3(1, 0, 0), U = new THREE.Vector3(), T = new THREE.Vector3(), c = new THREE.Vector3();
  const color = new THREE.Color();
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    curve.getPointAt(t, c); curve.getTangentAt(t, T);
    U.crossVectors(X, T).normalize();
    const w = interp('w', t), up = interp('u', t), dn = interp('d', t);
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      let xx = Math.sign(ca) * Math.pow(Math.abs(ca), 0.82) * w;
      let yy = Math.sign(sa) * Math.pow(Math.abs(sa), 0.92) * (sa > 0 ? up : dn);
      if (shape) { const r = shape(t, ca, sa); xx *= r.x; yy *= r.y; }
      pos.push(c.x + X.x * xx + U.x * yy, c.y + X.y * xx + U.y * yy, c.z + X.z * xx + U.z * yy);
      uv.push(j / radial * 3, t * 6);
      colorFn(color, t, ca, sa);
      col.push(color.r, color.g, color.b);
    }
  }
  const R = radial + 1;
  for (let i = 0; i < rings; i++) for (let j = 0; j < radial; j++) {
    const a = i * R + j, b = a + 1, cc = a + R, d = cc + 1;
    idx.push(a, cc, b, b, cc, d);
  }
  // 先端のふた
  const tipCenter = pos.length / 3;
  const tp = curve.getPointAt(1);
  pos.push(tp.x, tp.y, tp.z - 0.01); uv.push(0.5, 6);
  colorFn(color, 1, 0, 0); col.push(color.r, color.g, color.b);
  for (let j = 0; j < radial; j++) idx.push(rings * R + j, rings * R + j + 1, tipCenter);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return { geo: g, curve, interp };
}

function earGeometry() {
  const segU = 10, segV = 8, pos = [], uv = [], idx = [];
  for (let i = 0; i <= segU; i++) {
    const u = i / segU;
    const w = 0.062 * Math.sin(Math.PI * Math.min(1, 0.22 + u * 0.82)) * (1 - u * 0.25) + 0.002;
    for (let j = 0; j <= segV; j++) {
      const v = (j / segV) * 2 - 1;
      const x = v * w;
      const cup = (1 - v * v) * 0.034 * (1 - u * 0.8);
      pos.push(x, u * 0.2, cup - u * u * 0.03);
      uv.push(j / segV, u);
    }
  }
  const R = segV + 1;
  for (let i = 0; i < segU; i++) for (let j = 0; j < segV; j++) {
    const a = i * R + j, b = a + 1, c = a + R, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// たてがみ：首の頂部から右側へ垂れる毛束を1つのジオメトリにまとめる
function maneGeometry(curve, interp, t0, t1, count, side = 1) {
  const pos = [], uv = [], idx = [], aT = [];
  const X = new THREE.Vector3(1, 0, 0), U = new THREE.Vector3(), T = new THREE.Vector3(), c = new THREE.Vector3();
  let rnd = 3;
  const r = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < count; k++) {
    const t = t0 + (t1 - t0) * (k / (count - 1)) + (r() - 0.5) * 0.008;
    curve.getPointAt(t, c); curve.getTangentAt(t, T);
    U.crossVectors(X, T).normalize();
    const up = interp('u', t), w = interp('w', t);
    const base = c.clone().addScaledVector(U, up * 0.97).addScaledVector(X, side * w * 0.12);
    const len = 0.2 + r() * 0.16 + (1 - (t - t0) / (t1 - t0)) * 0.08;
    const width = 0.05 + r() * 0.03;
    const segs = 5;
    const start = pos.length / 3;
    const fx = side * (0.6 + r() * 0.3);
    for (let i = 0; i <= segs; i++) {
      const s = i / segs;
      // 少し立ち上がってから外側へ垂れる
      const out = Math.sin(Math.min(1, s * 1.6) * Math.PI * 0.5) * fx * len * 0.55;
      const lift = Math.sin(s * Math.PI) * 0.04 - s * s * len * 0.75;
      const p = base.clone().addScaledVector(X, out).addScaledVector(U, lift + 0.01);
      const hw = width * (1 - s * 0.55) * 0.5;
      pos.push(p.x + T.x * hw, p.y + T.y * hw, p.z + T.z * hw, p.x - T.x * hw, p.y - T.y * hw, p.z - T.z * hw);
      uv.push(0, s, 1, s);
      aT.push(t, s, t, s);
    }
    for (let i = 0; i < segs; i++) { const a = start + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(aT, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // 法線は上向きに寄せてやわらかく
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) { n.setXYZ(i, n.getX(i) * 0.3, Math.abs(n.getY(i)) * 0.5 + 0.6, n.getZ(i) * 0.3); }
  return g;
}

function strapAround(curve, interp, t, scale = 1.04, thick = 0.012, arc = [0, Math.PI * 2]) {
  const X = new THREE.Vector3(1, 0, 0), U = new THREE.Vector3(), T = new THREE.Vector3(), c = new THREE.Vector3();
  curve.getPointAt(t, c); curve.getTangentAt(t, T); U.crossVectors(X, T).normalize();
  const w = interp('w', t), up = interp('u', t), dn = interp('d', t);
  const pts = [];
  const N = 28;
  for (let i = 0; i <= N; i++) {
    const a = arc[0] + (arc[1] - arc[0]) * (i / N);
    const ca = Math.cos(a), sa = Math.sin(a);
    const xx = Math.sign(ca) * Math.pow(Math.abs(ca), 0.82) * w * scale;
    const yy = Math.sign(sa) * Math.pow(Math.abs(sa), 0.92) * (sa > 0 ? up : dn) * scale;
    pts.push(c.clone().addScaledVector(X, xx).addScaledVector(U, yy));
  }
  const cv = new THREE.CatmullRomCurve3(pts, arc[1] - arc[0] > 6);
  return new THREE.TubeGeometry(cv, 40, thick, 5, arc[1] - arc[0] > 6);
}

export class HorseRig {
  constructor() {
    this.root = new THREE.Group();        // 騎乗者の目の位置（プレイヤーの位置に追従）
    this.horseOffset = new THREE.Group(); // 目線に対する馬体の位置
    this.horseOffset.position.set(0, 0.24, 0.12);
    this.root.add(this.horseOffset);
    this.bodyBob = new THREE.Group();     // 馬体の上下動
    this.horseOffset.add(this.bodyBob);
    this.camHolder = new THREE.Group();   // カメラ（騎乗者の頭）
    this.root.add(this.camHolder);
    this.neckPivot = new THREE.Group();
    this.neckPivot.position.set(0, -1.05, -0.45);
    this.bodyBob.add(this.neckPivot);
    this.neckInner = new THREE.Group();
    this.neckInner.position.set(0, 1.05, 0.45);
    this.neckPivot.add(this.neckInner);
    this.time = 0;
    this.earState = { l: 0, r: 0, lt: 0, rt: 0, next: 1 };
    this.graze = 0; this.idleTime = 0; this.grazeTimer = 0;
    this.uniforms = { uTime: { value: 0 }, uSway: { value: 0.2 } };
    this._build();
  }

  _build() {
    const hairTex = hairTexture('#d6d0c8');
    const coatMat = new THREE.MeshStandardMaterial({ map: hairTex, vertexColors: true, roughness: 0.58, metalness: 0.0, envMapIntensity: 0.6 });
    this.coatMat = coatMat;
    const colorFn = (c, t, ca, sa) => {
      c.copy(COAT);
      if (sa < -0.3) c.lerp(DARK, (-sa - 0.3) * 0.2);
      // 星と流星（額から鼻へ）
      const star = Math.exp(-(((t - 0.22) / 0.07) ** 2)) * smoothstep(0.6, 0.9, sa);
      const blaze = smoothstep(0.25, 0.35, t) * (1 - smoothstep(0.8, 0.88, t)) * smoothstep(0.86, 0.97, sa);
      c.lerp(WHITE, Math.max(blaze, star) * 0.95);
      // 鼻先は黒っぽく
      c.lerp(DARK, smoothstep(0.78, 0.95, t) * 0.8);
    };
    const neckShape = (t, ca, sa) => ({ x: 1 + Math.sin(t * 16 + Math.atan2(sa, ca) * 2) * 0.03 * (1 - t), y: 1 });
    const neckColor = (c, t, ca, sa) => { c.copy(COAT); if (sa < 0) c.lerp(DARK, (-sa) * 0.25); };
    const { geo, curve, interp } = sweep(NECK, 60, 32, neckColor, neckShape);
    this.curve = curve; this.interp = interp;
    this.neckInner.add(new THREE.Mesh(geo, coatMat));
    // 頭部（頬の張り・目の上の隆起・鼻孔の膨らみ）
    const headShape = (t, ca, sa) => {
      const cheek = Math.exp(-(((t - 0.22) / 0.13) ** 2)) * Math.max(0, -sa) * 0.22;
      const brow = Math.exp(-(((t - 0.2) / 0.06) ** 2)) * Math.max(0, Math.abs(ca) - 0.2) * Math.max(0, sa + 0.3) * 0.22;
      const nostril = Math.exp(-(((t - 0.86) / 0.06) ** 2)) * Math.max(0, sa + 0.4) * 0.18;
      return { x: 1 + cheek + brow + nostril, y: 1 };
    };
    const head = sweep(HEAD, 48, 32, colorFn, headShape);
    this.hcurve = head.curve; this.hinterp = head.interp;
    this.neckInner.add(new THREE.Mesh(head.geo, coatMat));
    // 目
    const eyeM = new THREE.MeshStandardMaterial({ color: '#120b08', roughness: 0.08, metalness: 0.1, envMapIntensity: 1.2 });
    const he = this._frame(0.2, true);
    for (const side of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.024, 14, 10), eyeM);
      e.scale.set(0.6, 0.8, 1);
      e.position.copy(he.c).add(new THREE.Vector3(side * he.w * 1.13, 0, 0)).addScaledVector(he.U, he.u * 0.15);
      this.neckInner.add(e);
    }
    // 鼻孔
    const nf = this._frame(0.9, true);
    for (const side of [-1, 1]) {
      const n = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), new THREE.MeshStandardMaterial({ color: '#0d0806', roughness: 0.9 }));
      n.scale.set(0.6, 1.3, 0.5);
      n.position.copy(nf.c).add(new THREE.Vector3(side * nf.w * 0.75, 0, 0)).addScaledVector(nf.U, nf.u * 0.85);
      this.neckInner.add(n);
    }

    // 背中（鞍の前）
    const back = sweep([
      { p: [0, -1.18, 0.55], w: 0.44, u: 0.30, d: 0.5 },
      { p: [0, -1.16, 0.05], w: 0.43, u: 0.31, d: 0.5 },
      { p: [0, -1.1, -0.35], w: 0.34, u: 0.29, d: 0.48 },
      { p: [0, -1.06, -0.6], w: 0.27, u: 0.27, d: 0.46 },
    ], 16, 28, (c, t, ca, sa) => { c.copy(COAT); if (sa < 0) c.lerp(DARK, -sa * 0.25); });
    this.bodyBob.add(new THREE.Mesh(back.geo, coatMat));

    // 鞍の前橋
    const leather = new THREE.MeshStandardMaterial({ color: '#4a2c1a', roughness: 0.45, metalness: 0.05 });
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), leather);
    pommel.scale.set(1.35, 0.42, 0.9); pommel.position.set(0, -0.86, 0.02);
    this.bodyBob.add(pommel);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.02, 24, 1, false, Math.PI * 0.5, Math.PI), new THREE.MeshStandardMaterial({ color: '#d9d2c2', roughness: 0.9 }));
    pad.scale.set(1, 1, 0.7); pad.position.set(0, -0.865, 0.18); this.bodyBob.add(pad);

    // たてがみ・前髪
    const maneMat = new THREE.MeshStandardMaterial({ map: maneTexture('#170d08'), alphaTest: 0.38, side: THREE.DoubleSide, roughness: 0.75, color: '#ffffff', envMapIntensity: 0.25 });
    maneMat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = this.uniforms.uTime; sh.uniforms.uSway = this.uniforms.uSway;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aT; uniform float uTime; uniform float uSway;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float s = aT.y;
          float wv = sin(uTime * 5.0 - aT.x * 18.0) * 0.6 + sin(uTime * 8.3 + aT.x * 31.0) * 0.4;
          transformed.x += wv * s * s * uSway * 0.12;
          transformed.y += abs(wv) * s * uSway * 0.03;
          transformed.z += s * s * uSway * 0.05;`);
    };
    const mane = new THREE.Mesh(maneGeometry(curve, interp, 0.03, 0.97, 130, 1), maneMat);
    this.neckInner.add(mane);
    this.neckInner.add(new THREE.Mesh(this._forelock(), maneMat));
    this.maneMat = maneMat;

    // 耳
    const eg = earGeometry();
    const earOuter = new THREE.MeshStandardMaterial({ map: hairTex, color: COAT, roughness: 0.6, side: THREE.FrontSide });
    const earInner = new THREE.MeshStandardMaterial({ color: '#3a2620', roughness: 0.9, side: THREE.BackSide });
    const ef = this._frame(0.035, true);
    const c = ef.c, w = ef.w;
    const U = new THREE.Vector3(0, 1, 0), up = 0;
    this.ears = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.copy(c).add(new THREE.Vector3(side * w * 0.5, 0.075, 0.01));
      const tilt = new THREE.Group();
      tilt.rotation.z = -side * 0.22;
      tilt.rotation.x = -0.12;
      pivot.add(tilt);
      const e1 = new THREE.Mesh(eg, earOuter), e2 = new THREE.Mesh(eg, earInner);
      tilt.add(e1, e2);
      // 耳の内側の毛
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.1, 5, 1, true), new THREE.MeshStandardMaterial({ color: '#b8a898', roughness: 1, transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
      tuft.position.set(0, 0.06, -0.012); tilt.add(tuft);
      this.neckInner.add(pivot);
      this.ears.push({ pivot, tilt, side });
    }

    // 馬具（頭絡・手綱）
    const strap = new THREE.MeshStandardMaterial({ color: '#3a2214', roughness: 0.5 });
    const hc = this.hcurve, hi = this.hinterp;
    this.neckInner.add(new THREE.Mesh(strapAround(hc, hi, 0.08, 1.07, 0.011), strap));                      // 項革
    this.neckInner.add(new THREE.Mesh(strapAround(hc, hi, 0.14, 1.06, 0.009, [0.25, Math.PI - 0.25]), strap)); // 額革
    this.neckInner.add(new THREE.Mesh(strapAround(hc, hi, 0.66, 1.1, 0.011), strap));                       // 鼻革
    for (const side of [-1, 1]) {
      const pts = [];
      for (const t of [0.08, 0.3, 0.55, 0.8]) {
        const f = this._frame(t, true);
        pts.push(f.c.clone().add(new THREE.Vector3(side * f.w * 1.08, 0, 0)).addScaledVector(f.U, t > 0.7 ? -f.d * 0.3 : 0));
      }
      this.neckInner.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.01, 5), strap));
    }
    const metalM = new THREE.MeshStandardMaterial({ color: '#c9ccd0', roughness: 0.25, metalness: 1.0 });
    this.bitL = new THREE.Object3D(); this.bitR = new THREE.Object3D();
    const bf = this._frame(0.82, true);
    for (const [obj, side] of [[this.bitL, -1], [this.bitR, 1]]) {
      obj.position.copy(bf.c).add(new THREE.Vector3(side * bf.w * 1.15, 0, 0)).addScaledVector(bf.U, -bf.d * 0.35);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.005, 6, 16), metalM);
      ring.rotation.y = Math.PI / 2; obj.add(ring);
      this.neckInner.add(obj);
    }
    this.reinMat = strap;
    this.reins = [null, null];
    this.handL = new THREE.Vector3(-0.12, -0.8, -0.36);
    this.handR = new THREE.Vector3(0.12, -0.8, -0.36);
  }

  // 冬の白い息
  setBreathVisible(on) {
    this.breathOn = on;
    if (!this.puffs) {
      this.puffs = [];
      const nf = this._frame(0.93, true);
      this.nostril = nf.c.clone().addScaledVector(nf.U, nf.u * 0.4);
      this.breathDir = nf.T.clone().multiplyScalar(0.6).add(new THREE.Vector3(0, -0.15, -0.5)).normalize();
      for (let i = 0; i < 10; i++) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDotTexture(), color: '#f4f8fb', transparent: true, opacity: 0, depthWrite: false }));
        sp.visible = false; sp.userData.life = 0;
        this.neckInner.add(sp); this.puffs.push(sp);
      }
      this.breathPhase = 0; this.breathTimer = 0;
    }
    if (!on) this.puffs.forEach((p) => (p.visible = false));
  }

  _puff(strength) {
    const p = this.puffs.find((q) => q.userData.life <= 0);
    if (!p) return;
    p.userData.life = 1; p.userData.str = strength;
    p.position.copy(this.nostril); p.visible = true;
  }

  _updatePuffs(dt, s) {
    if (!this.breathOn || !this.puffs) return;
    // 駈歩は1完歩ごと、ほかは数秒ごとに息を吐く
    if (s.w.canter > 0.5) { if (this.breathPhase < 0.46 && s.phase >= 0.46) this._puff(1); }
    else { this.breathTimer -= dt; if (this.breathTimer <= 0) { this.breathTimer = s.w.trot > 0.5 ? 1.3 : 2.8 + Math.random(); this._puff(s.w.trot > 0.5 ? 0.8 : 0.55); } }
    this.breathPhase = s.phase;
    for (const p of this.puffs) {
      const u = p.userData;
      if (u.life <= 0) continue;
      u.life -= dt / 1.3;
      const k = 1 - u.life;
      p.position.addScaledVector(this.breathDir, dt * (0.5 - k * 0.3));
      p.position.y += dt * 0.05;
      p.scale.setScalar(0.06 + k * 0.45 * u.str);
      p.material.opacity = Math.max(0, Math.sin(Math.min(1, k * 3) * Math.PI * 0.5) * (1 - k) * 0.45 * u.str);
      if (u.life <= 0) p.visible = false;
    }
  }

  _frame(t, head = false) {
    const cv = head ? this.hcurve : this.curve, ip = head ? this.hinterp : this.interp;
    const c = cv.getPointAt(t), T = cv.getTangentAt(t);
    const U = new THREE.Vector3().crossVectors(new THREE.Vector3(1, 0, 0), T).normalize();
    return { c, T, U, w: ip('w', t), u: ip('u', t), d: ip('d', t) };
  }

  _forelock() {
    const pos = [], uv = [], idx = [], aT = [];
    const top = this._frame(0.02, true);
    let rnd = 11; const r = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 18; k++) {
      const off = (r() - 0.5) * top.w * 1.0;
      const segs = 5, len = 0.16 + r() * 0.1, width = 0.035 + r() * 0.02, start = pos.length / 3;
      for (let i = 0; i <= segs; i++) {
        const s = i / segs;
        const f = this._frame(Math.min(0.5, 0.02 + s * len / 0.6), true);
        const p = f.c.clone().add(new THREE.Vector3(off * (1 - s * 0.4) + (r() - 0.5) * 0.006, 0, 0)).addScaledVector(f.U, f.u * 1.02 + 0.012 + Math.sin(s * Math.PI) * 0.02);
        if (i === 0) p.addScaledVector(f.T, -0.03).addScaledVector(f.U, 0.03);
        const hw = width * (1 - s * 0.5) * 0.5;
        pos.push(p.x - hw, p.y, p.z, p.x + hw, p.y, p.z);
        uv.push(0, s, 1, s); aT.push(0.98, s, 0.98, s);
      }
      for (let i = 0; i < segs; i++) { const a = start + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aT', new THREE.Float32BufferAttribute(aT, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }

  _updateReins(sag) {
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    this.root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(this.bodyBob.matrixWorld).invert();
    [[this.bitL, this.handL], [this.bitR, this.handR]].forEach(([bit, hand], i) => {
      bit.getWorldPosition(a); a.applyMatrix4(inv);
      b.copy(hand);
      const mid = a.clone().lerp(b, 0.5); mid.y -= sag;
      const mid2 = a.clone().lerp(b, 0.22); mid2.y -= sag * 0.6;
      const curve = new THREE.CatmullRomCurve3([a.clone(), mid2, mid, b.clone()]);
      const g = new THREE.TubeGeometry(curve, 16, 0.009, 4);
      if (this.reins[i]) { this.reins[i].geometry.dispose(); this.reins[i].geometry = g; }
      else { this.reins[i] = new THREE.Mesh(g, this.reinMat); this.bodyBob.add(this.reins[i]); }
    });
  }

  /**
   * s: { dt, speed, phase, w:{stop,walk,trot,canter}, turn, lookYaw, shake, stamina01, affection01 }
   */
  update(s) {
    const dt = s.dt;
    this.time += dt;
    const t = this.time, ph = s.phase * Math.PI * 2, w = s.w;
    const shake = s.shake;
    // --- 馬体の上下・前後の揺れ ---
    const bobWalk = Math.sin(ph * 2) * 0.016;
    const bobTrot = -Math.cos(ph * 2) * 0.034;
    const bobCanter = Math.sin(ph) * 0.06 + Math.sin(ph * 2 + 0.5) * 0.012;
    const bob = w.walk * bobWalk + w.trot * bobTrot + w.canter * bobCanter;
    const pitch = w.walk * Math.sin(ph * 2 + 0.8) * 0.006 + w.canter * Math.sin(ph + 1.1) * 0.045 + w.trot * Math.sin(ph * 2) * 0.008;
    const roll = w.walk * Math.sin(ph) * 0.012 + w.trot * Math.sin(ph) * 0.006 + w.canter * Math.sin(ph + 0.4) * 0.01;
    this.bodyBob.position.y = bob * shake;
    this.bodyBob.rotation.x = pitch * shake;
    this.bodyBob.rotation.z = roll * shake;
    // 騎乗者の頭は少し遅れて小さく揺れる（相対的に馬の首が動いて見える）
    const camBob = (w.walk * Math.sin(ph * 2 - 0.5) * 0.010 + w.trot * -Math.cos(ph * 2 - 0.6) * 0.022 + w.canter * Math.sin(ph - 0.5) * 0.04) * shake;
    this.camHolder.position.set(0, camBob, w.canter * Math.sin(ph - 0.3) * 0.015 * shake);
    this.camHolder.rotation.z = roll * 0.5 * shake;
    this.camHolder.rotation.x = pitch * 0.35 * shake;

    // --- 首の上下（頷き）と左右 ---
    const nod = w.walk * Math.sin(ph * 2 + 0.3) * 0.045 + w.trot * Math.sin(ph * 2) * 0.012 + w.canter * Math.sin(ph + 0.9) * 0.085;
    // 停止中はときどき首を下げて草の匂いを嗅ぐ
    if (w.stop > 0.9) this.idleTime += dt; else { this.idleTime = 0; this.grazeTimer = 0; }
    let grazeTarget = 0;
    if (this.idleTime > 7) { this.grazeTimer += dt; grazeTarget = (this.grazeTimer % 12) < 6 ? 1 : 0; }
    this.graze = lerp(this.graze, grazeTarget, 1 - Math.exp(-dt * 1.2));
    const idleBreath = Math.sin(t * 1.3) * 0.008 * w.stop;
    const speedLift = -s.speed * 0.006;   // 速いほど首を伸ばす
    this.neckPivot.rotation.x = -(nod + idleBreath) + speedLift + this.graze * 0.55;
    const yawTarget = clamp(s.turn * 0.22, -0.2, 0.2) + Math.sin(t * 0.37) * 0.015 * w.stop;
    this.neckPivot.rotation.y = lerp(this.neckPivot.rotation.y, yawTarget, 1 - Math.exp(-dt * 3));
    this.neckPivot.rotation.z = -this.neckPivot.rotation.y * 0.3;

    // --- 耳 ---
    const es = this.earState;
    es.next -= dt;
    if (es.next <= 0) {
      es.next = 0.8 + Math.random() * 3.5;
      const which = Math.random();
      const listenBack = Math.random() < 0.25;
      if (which < 0.4) es.lt = listenBack ? 0.9 : (Math.random() - 0.4) * 0.5;
      else if (which < 0.8) es.rt = listenBack ? 0.9 : (Math.random() - 0.4) * 0.5;
      else { es.lt = es.rt = (Math.random() - 0.5) * 0.3; }
    }
    // 振り返ると耳が騎乗者へ向く
    const lookBack = clamp(Math.abs(s.lookYaw) / 1.6, 0, 1);
    const affection = s.affection01;
    const alert = s.w.canter * -0.35; // 駆けているときは耳を少し伏せ気味
    es.l = lerp(es.l, es.lt + lookBack * (s.lookYaw > 0 ? 0.7 : 0.2) + alert, 1 - Math.exp(-dt * 7));
    es.r = lerp(es.r, es.rt + lookBack * (s.lookYaw < 0 ? 0.7 : 0.2) + alert, 1 - Math.exp(-dt * 7));
    for (const e of this.ears) {
      const v = e.side < 0 ? es.l : es.r;
      e.pivot.rotation.x = -0.05 + Math.max(0, v) * 0.85 - affection * 0.08 + Math.sin(t * 9 + e.side) * 0.01 * w.trot;
      e.pivot.rotation.y = e.side * (0.15 + Math.max(0, v) * 0.9) + s.turn * 0.25 + (s.hint || 0) * 0.55;
    }

    // --- たてがみ ---
    this.uniforms.uTime.value = t;
    this.uniforms.uSway.value = 0.15 + s.speed * 0.12 + w.canter * 0.4;

    this._updatePuffs(dt, s);
    this._updateReins(0.07 + w.stop * 0.06 + this.graze * -0.04);
  }
}
