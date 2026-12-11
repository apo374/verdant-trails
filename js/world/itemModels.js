// ============================================================
//  アイテムの3Dモデル（すべて手続き的に生成）
//  items.js の model.type に対応する関数を追加すれば新しい形を増やせる
// ============================================================
import * as THREE from '../../vendor/three.module.js?v=20261211-223232';
import { mulberry32 } from './noise.js?v=20261211-223232';
import { droopStrip, bentTube, mergeGeometries } from './geo.js?v=20261211-223232';
import { hayTexture, barkTexture } from './textures.js?v=20261211-223232';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.r ?? 0.6, metalness: o.m ?? 0, emissive: o.e || '#000000', emissiveIntensity: o.ei ?? 1, transparent: !!o.t, opacity: o.op ?? 1, side: o.side || THREE.FrontSide, flatShading: !!o.flat });
const metal = (color) => std(color, { r: 0.28, m: 1.0 });
const gemMat = (color) => std(color, { r: 0.08, m: 0.1, e: color, ei: 0.25, t: true, op: 0.88, flat: true });

function leafShape(kind) {
  const s = new THREE.Shape();
  if (kind === 'maple') {
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.5 + (i / 10) * Math.PI * 2;
      const r = i % 2 === 0 ? 1 : 0.42;
      pts.push([Math.cos(a) * r, Math.sin(a) * r * 0.95]);
    }
    s.moveTo(0, -0.2);
    pts.slice(1, -1).forEach(([x, y]) => s.lineTo(x, y));
    s.lineTo(0, -0.2);
  } else {
    s.moveTo(0, -1);
    s.bezierCurveTo(0.6, -0.6, 0.55, 0.5, 0, 1);
    s.bezierCurveTo(-0.55, 0.5, -0.6, -0.6, 0, -1);
  }
  return s;
}

const B = {
  apple(m) {
    const g = new THREE.Group();
    const geo = new THREE.SphereGeometry(0.16, 20, 14);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), r = Math.hypot(p.getX(i), p.getZ(i));
      p.setY(i, y * 0.9 - (r < 0.05 ? (0.05 - r) * 0.9 * Math.sign(y) : 0));
    }
    geo.computeVertexNormals();
    const mat = m.gold ? std(m.color, { r: 0.25, m: 0.9, e: '#5a3d08', ei: 0.6 }) : std(m.color, { r: 0.42 });
    const a = new THREE.Mesh(geo, mat); a.position.y = 0.14; g.add(a);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.08, 5), std('#5a3a1e')); stem.position.set(0, 0.29, 0); stem.rotation.z = 0.2; g.add(stem);
    const leaf = new THREE.Mesh(new THREE.ShapeGeometry(leafShape('oval')), std(m.gold ? '#c9a23a' : '#4f8a2e', { side: THREE.DoubleSide, m: m.gold ? 0.8 : 0 }));
    leaf.scale.setScalar(0.05); leaf.position.set(0.04, 0.3, 0); leaf.rotation.set(-1.0, 0.4, -0.8); g.add(leaf);
    return g;
  },
  carrot() {
    const g = new THREE.Group();
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.38, 10), std('#e8742a', { r: 0.5 }));
    c.rotation.z = Math.PI / 2 + 0.15; c.position.set(0, 0.07, 0); g.add(c);
    for (let i = 0; i < 4; i++) {
      const l = new THREE.Mesh(droopStrip(0.22, 0.05, 0.05, 4), std('#4a8a2c', { side: THREE.DoubleSide }));
      l.position.set(-0.2, 0.08, 0); l.rotation.set(0.2 + i * 0.4, -Math.PI / 2 + (i - 1.5) * 0.3, 0.3); g.add(l);
    }
    return g;
  },
  hay() {
    const g = new THREE.Group();
    const mat = std('#d8b864', { r: 0.9 }); mat.map = hayTexture();
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.28, 12), mat); b.position.y = 0.14; b.rotation.z = 0.15; g.add(b);
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.012, 4, 16), std('#8a5a2a')); tie.rotation.x = Math.PI / 2; tie.position.y = 0.14; g.add(tie);
    return g;
  },
  nut() {
    const g = new THREE.Group();
    const geo = new THREE.SphereGeometry(0.1, 14, 10);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setY(i, y > 0 ? y * 1.25 * (1 - Math.abs(p.getX(i)) * 0.6) : y * 0.6); }
    geo.computeVertexNormals();
    const n = new THREE.Mesh(geo, std('#6b3a1e', { r: 0.3 })); n.position.y = 0.07; g.add(n);
    const bot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 6, 0, Math.PI * 2, Math.PI * 0.6, Math.PI * 0.4), std('#c9a87a', { r: 0.9 })); bot.position.y = 0.07; g.add(bot);
    const n2 = n.clone(); n2.position.set(0.14, 0.06, 0.05); n2.rotation.z = -0.5; g.add(n2);
    return g;
  },
  pinecone() {
    const g = new THREE.Group();
    const mat = std('#7a5232', { r: 0.8 });
    const scale = new THREE.ConeGeometry(0.035, 0.06, 4);
    for (let i = 0; i < 46; i++) {
      const t = i / 46, y = t * 0.26, r = 0.09 * Math.sin(Math.PI * (0.1 + t * 0.85));
      const a = i * 2.4;
      const s = new THREE.Mesh(scale, mat);
      s.position.set(Math.cos(a) * r, y + 0.04, Math.sin(a) * r);
      s.lookAt(Math.cos(a) * r * 3, y - 0.05, Math.sin(a) * r * 3); s.rotateX(Math.PI / 2);
      g.add(s);
    }
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.26, 8), mat); core.position.y = 0.17; g.add(core);
    g.rotation.z = Math.PI / 2 - 0.2; g.position.y = 0.0;
    const w = new THREE.Group(); g.position.set(0.13, 0.09, 0); w.add(g);
    return w;
  },
  leaf(m) {
    const g = new THREE.Group();
    const geo = new THREE.ShapeGeometry(leafShape(m.shape), 6);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getX(i)) * 0.25 + p.getY(i) * p.getY(i) * 0.08);
    geo.computeVertexNormals();
    const l = new THREE.Mesh(geo, std(m.color, { side: THREE.DoubleSide, r: 0.7 }));
    l.scale.setScalar(0.16); l.rotation.x = -Math.PI / 2 + 0.15; l.position.y = 0.03; g.add(l);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.12, 4), std('#6a4a2a'));
    stem.rotation.x = Math.PI / 2; stem.position.set(0, 0.03, 0.2); g.add(stem);
    return g;
  },
  berries(m) {
    const g = new THREE.Group(), rnd = mulberry32(5);
    const mat = std(m.color, { r: m.strawberry ? 0.4 : 0.55 });
    const n = m.strawberry ? 5 : 9;
    for (let i = 0; i < n; i++) {
      const geo = m.strawberry ? new THREE.ConeGeometry(0.035, 0.06, 8) : new THREE.SphereGeometry(0.03, 10, 8);
      const b = new THREE.Mesh(geo, mat);
      b.position.set((rnd() - 0.5) * 0.18, 0.05 + rnd() * 0.05, (rnd() - 0.5) * 0.18);
      if (m.strawberry) b.rotation.x = Math.PI;
      g.add(b);
    }
    for (let i = 0; i < 3; i++) {
      const l = new THREE.Mesh(new THREE.ShapeGeometry(leafShape('oval')), std('#3f7a2c', { side: THREE.DoubleSide }));
      l.scale.setScalar(0.07); l.rotation.set(-Math.PI / 2 + 0.3, 0, i * 2.1); l.position.y = 0.02; g.add(l);
    }
    return g;
  },
  fern() {
    const g = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const l = new THREE.Mesh(droopStrip(0.32, 0.12, 0.12, 6), std('#4f8a36', { side: THREE.DoubleSide }));
      l.rotation.set(-0.7, (i / 6) * Math.PI * 2, 0); l.position.y = 0.04; g.add(l);
    }
    return g;
  },
  mushroom(m) {
    const g = new THREE.Group();
    const stemG = new THREE.LatheGeometry([[0.0, 0], [0.035, 0], [0.03, 0.08], [0.025, 0.16], [0, 0.16]].map(([x, y]) => new THREE.Vector2(x, y)), 10);
    g.add(new THREE.Mesh(stemG, std('#f2e6c4', { r: 0.8 })));
    const capG = new THREE.LatheGeometry([[0, 0.24], [0.06, 0.235], [0.1, 0.2], [0.115, 0.16], [0.02, 0.15]].map(([x, y]) => new THREE.Vector2(x, y)), 18);
    g.add(new THREE.Mesh(capG, std(m.cap, { r: 0.35 })));
    const volva = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 6, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), std('#f6f2e8', { r: 0.9, side: THREE.DoubleSide }));
    volva.position.y = 0.035; g.add(volva);
    const g2 = g.clone(); g2.scale.setScalar(0.65); g2.position.set(0.1, 0, 0.06); g2.rotation.z = -0.2;
    const w = new THREE.Group(); w.add(g, g2); w.scale.setScalar(1.3);
    return w;
  },
  pebble(m) {
    const g = new THREE.Group();
    const geo = new THREE.SphereGeometry(0.1, 16, 10); geo.scale(1.3, 0.55, 1);
    const p = new THREE.Mesh(geo, std(m.color, { r: 0.55 })); p.position.y = 0.05; g.add(p);
    const p2 = new THREE.Mesh(geo, std(m.color, { r: 0.6 })); p2.scale.setScalar(0.6); p2.position.set(0.15, 0.03, 0.06); g.add(p2);
    return g;
  },
  tuft(m) {
    const g = new THREE.Group();
    const mat = std(m.color, { side: THREE.DoubleSide, r: 0.7 });
    for (let i = 0; i < (m.herb ? 7 : 11); i++) {
      const l = new THREE.Mesh(m.herb ? new THREE.ShapeGeometry(leafShape('oval')) : droopStrip(0.25 + (i % 3) * 0.05, 0.035, 0.06, 4), mat);
      if (m.herb) { l.scale.setScalar(0.06); l.position.set(Math.cos(i) * 0.05, 0.08 + i * 0.015, Math.sin(i) * 0.05); l.rotation.set(-0.5, i * 1.3, 0); }
      else { l.rotation.set(-1.3 + (i % 3) * 0.15, (i / 11) * Math.PI * 2, 0); }
      g.add(l);
    }
    if (m.herb) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.2, 4), mat); s.position.y = 0.1; g.add(s); }
    return g;
  },
  weed(m) {
    const g = new THREE.Group();
    const mat = std(m.color, { side: THREE.DoubleSide, r: 0.5 });
    for (let i = 0; i < 6; i++) {
      const l = new THREE.Mesh(droopStrip(0.35, 0.06, 0.02, 6, 1.2), mat);
      l.rotation.set(-Math.PI / 2 + 0.05, (i / 6) * Math.PI * 2, 0); l.position.y = 0.02; g.add(l);
    }
    return g;
  },
  flower(m) {
    const g = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, m.stem, 5), std('#3f7a2c')); stem.position.y = m.stem / 2; g.add(stem);
    const petM = std(m.petal, { side: THREE.DoubleSide, r: 0.6 });
    const pet = new THREE.Mesh(new THREE.ShapeGeometry(leafShape('oval')), petM);
    for (let i = 0; i < m.petals; i++) {
      const p = pet.clone();
      const a = (i / m.petals) * Math.PI * 2;
      p.scale.set(m.size * (m.petals > 8 ? 0.25 : 0.45), m.size * 0.55, 1);
      p.position.set(Math.cos(a) * m.size * 0.5, m.stem, Math.sin(a) * m.size * 0.5);
      p.rotation.set(-Math.PI / 2 + 0.25, 0, -a + Math.PI / 2);
      p.rotation.order = 'YXZ'; p.rotation.y = -a + Math.PI / 2; p.rotation.x = -Math.PI / 2 + 0.3; p.rotation.z = 0;
      g.add(p);
    }
    const c = new THREE.Mesh(new THREE.SphereGeometry(m.size * 0.28, 10, 6), std(m.center, { r: 0.8 })); c.scale.y = 0.5; c.position.y = m.stem + 0.01; g.add(c);
    for (let i = 0; i < 2; i++) {
      const l = new THREE.Mesh(new THREE.ShapeGeometry(leafShape('oval')), std('#3f7a2c', { side: THREE.DoubleSide }));
      l.scale.set(0.035, 0.08, 1); l.position.set(0, m.stem * 0.3, 0); l.rotation.set(-0.8, i * Math.PI, 0); g.add(l);
    }
    return g;
  },
  shell_spiral(m) {
    const g = new THREE.Group();
    const pts = [];
    const turns = m.big ? 4.2 : 3.4;
    for (let i = 0; i <= 40; i++) {
      const t = i / 40, a = t * Math.PI * 2 * turns, r = 0.012 + t * (m.big ? 0.1 : 0.06);
      pts.push([Math.cos(a) * r * 0.6, (1 - t) * (m.big ? 0.26 : 0.16), Math.sin(a) * r * 0.6]);
    }
    const geo = bentTube(pts, 0.006, m.big ? 0.07 : 0.045, 10, { segs: 60 });
    const s = new THREE.Mesh(geo, std(m.color, { r: 0.35 }));
    s.rotation.z = Math.PI / 2 - 0.3; s.position.set(0.1, 0.06, 0); g.add(s);
    return g;
  },
  shell_clam(m) {
    const g = new THREE.Group();
    const geo = new THREE.SphereGeometry(0.12, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.4);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i));
      p.setY(i, p.getY(i) + Math.sin(a * 14) * 0.004);
    }
    geo.scale(1.2, 0.6, 1); geo.computeVertexNormals();
    const top = new THREE.Mesh(geo, std(m.color, { r: 0.4, side: THREE.DoubleSide }));
    top.position.y = -0.03; g.add(top);
    const bot = top.clone(); bot.rotation.x = 2.5; bot.position.set(0, 0.03, -0.09); g.add(bot);
    return g;
  },
  shell_frag(m) {
    const g = new THREE.Group();
    const geo = new THREE.SphereGeometry(0.1, 10, 6, 0, 1.8, 0, Math.PI * 0.35);
    const s = new THREE.Mesh(geo, std(m.color, { r: 0.3, side: THREE.DoubleSide, m: 0.15 }));
    s.position.y = -0.05; g.add(s);
    const s2 = s.clone(); s2.rotation.y = 2.4; s2.position.set(0.12, -0.06, 0.04); s2.scale.setScalar(0.7); g.add(s2);
    return g;
  },
  seaglass(m) {
    const g = new THREE.Group();
    const geo = new THREE.DodecahedronGeometry(0.07, 1); geo.scale(1.3, 0.5, 1);
    const s = new THREE.Mesh(geo, std(m.color, { r: 0.55, t: true, op: 0.78, e: m.color, ei: 0.15 }));
    s.position.y = 0.035; g.add(s);
    const s2 = new THREE.Mesh(geo, std('#c9e8f0', { r: 0.6, t: true, op: 0.75 })); s2.scale.setScalar(0.6); s2.position.set(0.13, 0.025, 0.05); g.add(s2);
    return g;
  },
  crystal(m) {
    const g = new THREE.Group();
    const mat = gemMat(m.color);
    for (let i = 0; i < 5; i++) {
      const h = 0.14 + (i % 3) * 0.06;
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, h, 6), mat);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.04, 6), mat); tip.position.y = h / 2 + 0.02; c.add(tip);
      c.position.set(Math.cos(i * 1.3) * 0.03, h / 2, Math.sin(i * 1.3) * 0.03);
      c.rotation.set(Math.cos(i * 2) * 0.4, 0, Math.sin(i * 2) * 0.4);
      g.add(c);
    }
    const base = new THREE.Mesh(new THREE.DodecahedronGeometry(0.06, 0), std('#8a8478', { flat: true })); base.scale.y = 0.5; g.add(base);
    return g;
  },
  lily() {
    const g = new THREE.Group();
    const pad = new THREE.Mesh(new THREE.CircleGeometry(0.22, 24, 0.3, Math.PI * 2 - 0.3), std('#3f7a3a', { side: THREE.DoubleSide, r: 0.4 }));
    pad.rotation.x = -Math.PI / 2; pad.position.y = 0.01; g.add(pad);
    const petM = std('#fbf7f0', { side: THREE.DoubleSide, r: 0.5, e: '#fff6ee', ei: 0.08 });
    for (let k = 0; k < 2; k++) for (let i = 0; i < 8; i++) {
      const p = new THREE.Mesh(new THREE.ShapeGeometry(leafShape('oval')), petM);
      const a = (i / 8) * Math.PI * 2 + k * 0.4;
      p.scale.set(0.025, 0.06, 1);
      p.rotation.order = 'YXZ'; p.rotation.y = -a; p.rotation.x = -0.6 - k * 0.5;
      p.position.set(Math.cos(a) * 0.035, 0.05, Math.sin(a) * 0.035);
      g.add(p);
    }
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), std('#f2c94c')); c.position.y = 0.05; g.add(c);
    return g;
  },
  driftwood() {
    const g = new THREE.Group();
    const w = new THREE.Mesh(bentTube([[-0.25, 0.04, 0], [0, 0.07, 0.04], [0.28, 0.04, -0.03]], 0.04, 0.025, 7, { segs: 6 }), std('#b5aa98', { r: 0.95 }));
    const br = new THREE.Mesh(bentTube([[0.05, 0.06, 0.02], [0.12, 0.08, 0.12]], 0.02, 0.01, 5, { segs: 3 }), std('#b5aa98', { r: 0.95 }));
    g.add(w, br);
    return g;
  },
  coconut() {
    const g = new THREE.Group();
    const geo = new THREE.SphereGeometry(0.13, 14, 10); geo.scale(1, 0.9, 1.15);
    const c = new THREE.Mesh(geo, std('#6a4a2a', { r: 0.95 })); c.position.y = 0.11; g.add(c);
    return g;
  },
  clover() {
    const g = new THREE.Group();
    const mat = std('#4f9a3c', { side: THREE.DoubleSide, r: 0.6 });
    for (let k = 0; k < 3; k++) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.1, 4), mat);
      const ox = (k - 1) * 0.08, oz = (k % 2) * 0.05;
      stem.position.set(ox, 0.05, oz); g.add(stem);
      for (let i = 0; i < (k === 1 ? 4 : 3); i++) {
        const leaf = new THREE.Mesh(new THREE.CircleGeometry(0.03, 10), mat);
        const a = (i / (k === 1 ? 4 : 3)) * Math.PI * 2;
        leaf.rotation.x = -Math.PI / 2 + 0.2; leaf.position.set(ox + Math.cos(a) * 0.028, 0.1, oz + Math.sin(a) * 0.028); g.add(leaf);
      }
    }
    return g;
  },
  // ---------- 季節限定 ----------
  cicada() {
    const g = new THREE.Group();
    const mat = std('#a5743a', { r: 0.35, t: true, op: 0.85 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), mat); body.scale.set(0.8, 0.7, 1.6); body.position.y = 0.04; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), mat); head.scale.set(1.3, 0.8, 0.9); head.position.set(0, 0.045, -0.085); g.add(head);
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? 1 : -1, z = -0.04 + Math.floor(i / 2) * 0.035;
      const leg = new THREE.Mesh(bentTube([[side * 0.03, 0.03, z], [side * 0.06, 0.03, z - 0.01], [side * 0.075, 0.0, z + 0.01]], 0.005, 0.003, 4, { segs: 3 }), mat);
      g.add(leg);
    }
    return g;
  },
  beetle() {
    const g = new THREE.Group();
    const shell = std('#3a1e10', { r: 0.18, m: 0.2 });
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 10), shell); b.scale.set(1, 0.6, 1.4); b.position.y = 0.045; g.add(b);
    const th = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), shell); th.scale.set(1.1, 0.7, 0.9); th.position.set(0, 0.05, -0.085); g.add(th);
    const horn = new THREE.Mesh(bentTube([[0, 0.05, -0.11], [0, 0.09, -0.15], [0, 0.12, -0.14]], 0.011, 0.005, 5, { segs: 4 }), shell); g.add(horn);
    const horn2 = new THREE.Mesh(bentTube([[0, 0.07, -0.09], [0, 0.09, -0.12]], 0.008, 0.004, 5, { segs: 2 }), shell); g.add(horn2);
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? 1 : -1, z = -0.04 + Math.floor(i / 2) * 0.04;
      g.add(new THREE.Mesh(bentTube([[side * 0.04, 0.03, z], [side * 0.08, 0.025, z + 0.01], [side * 0.095, 0.0, z + 0.02]], 0.005, 0.003, 4, { segs: 3 }), shell));
    }
    return g;
  },
  crab(m) {
    const g = new THREE.Group();
    const mat = std(m.color, { r: 0.4 });
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 8), mat); b.scale.set(1.3, 0.45, 1); b.position.y = 0.03; g.add(b);
    for (const side of [-1, 1]) {
      const claw = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 6), mat); claw.scale.set(1, 0.7, 1.4); claw.position.set(side * 0.06, 0.035, -0.06); g.add(claw);
      for (let i = 0; i < 4; i++) g.add(new THREE.Mesh(bentTube([[side * 0.05, 0.025, -0.02 + i * 0.018], [side * 0.09, 0.03, -0.02 + i * 0.022], [side * 0.11, 0.0, -0.01 + i * 0.025]], 0.005, 0.003, 4, { segs: 3 }), mat));
    }
    for (const side of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 4), std('#111')); e.position.set(side * 0.015, 0.055, -0.045); g.add(e); }
    return g;
  },
  feather(m) {
    const g = new THREE.Group();
    const geo = new THREE.ShapeGeometry(leafShape('oval'), 6);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { p.setX(i, p.getX(i) * 0.55); p.setZ(i, Math.sin(p.getY(i) * 1.5) * 0.08); }
    geo.computeVertexNormals();
    const f = new THREE.Mesh(geo, std(m.color, { side: THREE.DoubleSide, r: 0.35, m: 0.15 }));
    f.scale.setScalar(0.16); f.rotation.set(-Math.PI / 2 + 0.1, 0, 0.4); f.position.y = 0.02; g.add(f);
    const q = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.004, 0.36, 4), std('#efe8dc'));
    q.rotation.set(Math.PI / 2, 0, 0.4); q.position.y = 0.025; g.add(q);
    return g;
  },
  starfish(m) {
    const g = new THREE.Group();
    const s = new THREE.Shape();
    for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.045 : 0.13; (i ? s.lineTo : s.moveTo).call(s, Math.cos(a) * r, Math.sin(a) * r); }
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3 });
    const st = new THREE.Mesh(geo, std(m.color, { r: 0.75 })); st.rotation.x = -Math.PI / 2; st.position.y = 0.015; g.add(st);
    return g;
  },
  watermelon() {
    const g = new THREE.Group();
    const flesh = new THREE.Shape(); flesh.moveTo(-0.14, 0); flesh.absarc(0, 0, 0.14, Math.PI, 0, true); flesh.lineTo(-0.14, 0);
    const ex = { depth: 0.05, bevelEnabled: false };
    const red = new THREE.Mesh(new THREE.ExtrudeGeometry(flesh, ex), std('#e8483e', { r: 0.6 }));
    red.rotation.x = Math.PI; red.position.set(0, 0.0, 0.025); g.add(red);
    const rind = new THREE.Mesh(new THREE.TorusGeometry(0.143, 0.012, 6, 24, Math.PI), std('#2f6a2a', { r: 0.5 }));
    rind.rotation.z = Math.PI; g.add(rind);
    for (let i = 0; i < 7; i++) { const sd = new THREE.Mesh(new THREE.SphereGeometry(0.007, 6, 4), std('#1a1410')); sd.scale.set(0.7, 1.2, 0.5); const a = Math.PI + 0.4 + i * 0.33; sd.position.set(Math.cos(a) * 0.08, Math.sin(a) * 0.08, 0.027); g.add(sd); }
    const w = new THREE.Group(); g.rotation.x = -1.2; g.position.y = 0.04; w.add(g);
    return w;
  },
  lantern(m) {
    const g = new THREE.Group();
    const geo = new THREE.SphereGeometry(0.06, 10, 10);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)); const r = 1 + 0.12 * Math.cos(a * 5); p.setX(i, p.getX(i) * r); p.setZ(i, p.getZ(i) * r); p.setY(i, y < 0 ? y * 1.5 : y); }
    geo.computeVertexNormals();
    const l = new THREE.Mesh(geo, std(m.color, { r: 0.7, t: true, op: 0.92 })); l.position.y = 0.09; g.add(l);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.08, 4), std('#5a6a2a')); st.position.y = 0.17; g.add(st);
    const l2 = l.clone(); l2.scale.setScalar(0.75); l2.position.set(0.09, 0.07, 0.03); g.add(l2);
    return g;
  },
  wheat() {
    const g = new THREE.Group();
    const gold = std('#d8b456', { r: 0.6 });
    for (let k = 0; k < 3; k++) {
      const stalk = new THREE.Mesh(bentTube([[0, 0, 0], [0.02 * k, 0.15, 0.01], [0.05 * k - 0.04, 0.3, 0.02 * k]], 0.004, 0.003, 4, { segs: 4 }), gold);
      g.add(stalk);
      for (let i = 0; i < 10; i++) {
        const gr = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 4), gold); gr.scale.set(0.8, 1.5, 0.8);
        gr.position.set(0.05 * k - 0.04 + (i % 2 ? 0.007 : -0.007), 0.3 + i * 0.012, 0.02 * k); g.add(gr);
      }
    }
    const w = new THREE.Group(); g.rotation.z = Math.PI / 2 - 0.2; g.position.set(0.15, 0.02, 0); w.add(g);
    return w;
  },
  bud(m) {
    const g = new THREE.Group();
    if (m.round) {
      for (let i = 0; i < 7; i++) {
        const l = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8, 0, Math.PI), std(m.color, { r: 0.6, side: THREE.DoubleSide }));
        l.scale.set(0.8, 1.2, 0.8); l.rotation.y = i * 0.9; l.rotation.x = -0.2; l.position.y = 0.04; g.add(l);
      }
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), std('#d8dc8a')); core.position.y = 0.06; g.add(core);
    } else {
      const twig = new THREE.Mesh(bentTube([[-0.15, 0.02, 0], [0, 0.03, 0.02], [0.15, 0.025, -0.01]], 0.008, 0.005, 5, { segs: 4 }), std('#5a4030', { r: 0.9 }));
      g.add(twig);
      for (const [x, a] of [[-0.06, 0.8], [0.04, -0.7], [0.15, 0]]) {
        const b = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.04, 8), std(m.color, { r: 0.5 }));
        b.position.set(x, 0.04, 0.01); b.rotation.z = a; g.add(b);
      }
    }
    return g;
  },
  snowflake() {
    const g = new THREE.Group();
    const mat = std('#eaf6ff', { r: 0.1, e: '#bfe0ff', ei: 0.5, t: true, op: 0.92 });
    for (let i = 0; i < 6; i++) {
      const arm = new THREE.Group(); arm.rotation.y = (i / 6) * Math.PI * 2;
      const main = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.004, 0.11), mat); main.position.z = 0.055; arm.add(main);
      for (const z of [0.04, 0.075]) for (const sd of [-1, 1]) {
        const br = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.004, 0.035), mat);
        br.position.set(sd * 0.011, 0, z + 0.01); br.rotation.y = sd * 0.8; arm.add(br);
      }
      g.add(arm);
    }
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.005, 6), mat); g.add(c);
    g.position.y = 0.02; g.rotation.x = 0.15;
    const w = new THREE.Group(); w.add(g); return w;
  },
  icicle() {
    const g = new THREE.Group();
    const mat = std('#e4f4ff', { r: 0.05, t: true, op: 0.75, e: '#cfe8ff', ei: 0.25 });
    const geo = new THREE.ConeGeometry(0.03, 0.32, 10, 4);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); const r = 1 + 0.18 * Math.sin(y * 50); p.setX(i, p.getX(i) * r); p.setZ(i, p.getZ(i) * r); }
    geo.computeVertexNormals();
    const ic = new THREE.Mesh(geo, mat); ic.rotation.z = Math.PI / 2 + 0.1; ic.position.y = 0.03; g.add(ic);
    const ic2 = ic.clone(); ic2.scale.setScalar(0.6); ic2.position.set(-0.02, 0.025, 0.05); ic2.rotation.y = 0.5; g.add(ic2);
    return g;
  },
  holly() {
    const g = new THREE.Group();
    const s = new THREE.Shape();
    s.moveTo(0, -1);
    const pts = [[0.35, -0.7], [0.55, -0.75], [0.5, -0.35], [0.7, -0.2], [0.5, 0.1], [0.65, 0.35], [0.4, 0.45], [0.35, 0.8], [0, 1]];
    pts.forEach(([x, y]) => s.lineTo(x, y));
    [...pts].reverse().slice(1).forEach(([x, y]) => s.lineTo(-x, y)); s.lineTo(0, -1);
    const lm = std('#1f5a2a', { side: THREE.DoubleSide, r: 0.25 });
    for (const [a, x] of [[0.5, -0.04], [-0.6, 0.05], [2.4, 0.0]]) {
      const l = new THREE.Mesh(new THREE.ShapeGeometry(s), lm); l.scale.setScalar(0.07); l.rotation.set(-Math.PI / 2 + 0.2, 0, a); l.position.set(x, 0.02, 0); g.add(l);
    }
    for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), std('#c8202a', { r: 0.25 })); b.position.set(Math.cos(i * 2.1) * 0.018, 0.035, Math.sin(i * 2.1) * 0.018); g.add(b); }
    return g;
  },
  // ---------- 宝物 ----------
  coin(m) {
    const g = new THREE.Group();
    const mat = metal(m.color);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.014, 28), mat);
    c.position.y = 0.04; c.rotation.x = 0.35; g.add(c);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.006, 6, 28), mat); rim.rotation.x = Math.PI / 2; c.add(rim);
    const emb = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.018, m.skull ? 6 : 16), mat); c.add(emb);
    const c2 = c.clone(); c2.position.set(0.09, 0.012, 0.05); c2.rotation.set(-0.05, 0.4, 0.02); g.add(c2);
    return g;
  },
  ring(m) {
    const g = new THREE.Group();
    const s = m.big ? 1.25 : 1;
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.06 * s, 0.012 * s, 10, 32), metal(m.metal));
    r.rotation.x = Math.PI / 2 - 0.5; r.position.y = 0.06 * s; g.add(r);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.025 * s, 0), gemMat(m.gem));
    gem.position.set(0, 0.06 * s + 0.055 * s, 0.035 * s); gem.scale.y = 0.75; g.add(gem);
    return g;
  },
  gem(m) {
    const g = new THREE.Group();
    const geo = m.cut === 'emerald' ? new THREE.CylinderGeometry(0.05, 0.07, 0.06, 8, 1) : new THREE.OctahedronGeometry(0.075, 1);
    const s = new THREE.Mesh(geo, gemMat(m.color));
    if (m.cut !== 'emerald') s.scale.y = 0.8;
    s.position.y = 0.06; s.rotation.set(0.3, 0.5, 0.2); g.add(s);
    return g;
  },
  crown(m) {
    const g = new THREE.Group();
    const mat = metal(m.metal);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.06, 32, 1, true), std(m.metal, { r: 0.25, m: 1, side: THREE.DoubleSide }));
    band.position.y = 0.04; g.add(band);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.08, 4), mat);
      sp.position.set(Math.cos(a) * 0.105, 0.11, Math.sin(a) * 0.105); g.add(sp);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 4), mat); ball.position.set(0, 0.045, 0); sp.add(ball);
      if (i % 2 === 0) { const gm = new THREE.Mesh(new THREE.OctahedronGeometry(0.014, 0), gemMat(m.gem)); gm.position.set(Math.cos(a) * 0.112, 0.04, Math.sin(a) * 0.112); g.add(gm); }
    }
    g.rotation.z = 0.15;
    return g;
  },
  pendant(m) {
    const g = new THREE.Group();
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.004, 4, 40), metal(m.metal)); chain.rotation.x = Math.PI / 2; chain.position.y = 0.006; g.add(chain);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.007, 6, 20), metal(m.metal)); frame.rotation.x = -Math.PI / 2 + 0.3; frame.position.set(0, 0.03, 0.12); g.add(frame);
    const st = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 8), gemMat(m.gem)); st.scale.set(1, 0.5, 1.3); st.position.copy(frame.position); g.add(st);
    return g;
  },
  vial(m) {
    const g = new THREE.Group();
    const glass = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.04, 0], [0.045, 0.02], [0.045, 0.1], [0.02, 0.13], [0.018, 0.16], [0, 0.16]].map(([x, y]) => new THREE.Vector2(x, y)), 16), std('#dfeff2', { t: true, op: 0.35, r: 0.05 }));
    const gold = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.04, 0.06, 14), std(m.color, { r: 0.3, m: 0.9, e: '#5a4210', ei: 0.4 })); gold.position.y = 0.035;
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.018, 0.035, 8), std('#9a7a52')); cork.position.y = 0.17;
    const v = new THREE.Group(); v.add(glass, gold, cork); v.rotation.z = Math.PI / 2 - 0.1; v.position.set(0.08, 0.045, 0); g.add(v);
    return g;
  },
  bell(m) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.12], [0.03, 0.115], [0.045, 0.08], [0.06, 0.02], [0.07, 0], [0.065, 0.005]].map(([x, y]) => new THREE.Vector2(x, y)), 20), std(m.metal, { r: 0.25, m: 1, side: THREE.DoubleSide }));
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.004, 6, 12), metal(m.metal)); loop.position.y = 0.13;
    const v = new THREE.Group(); v.add(b, loop); v.rotation.z = 1.2; v.position.y = 0.06; g.add(v);
    const ribbon = new THREE.Mesh(droopStrip(0.18, 0.025, 0.02, 4), std('#9a2a2a', { side: THREE.DoubleSide })); ribbon.position.set(-0.08, 0.01, 0); ribbon.rotation.y = 1.2; g.add(ribbon);
    return g;
  },
  hairpin(m) {
    const g = new THREE.Group();
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.22, 6), metal(m.metal)); pin.rotation.z = Math.PI / 2; pin.position.set(0, 0.01, 0); g.add(pin);
    for (let i = 0; i < 5; i++) {
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.016, 0), gemMat(m.gem));
      const a = (i / 5) * Math.PI * 2;
      c.position.set(-0.11 + Math.cos(a) * 0.025, 0.02, Math.sin(a) * 0.025); g.add(c);
    }
    const ctr = new THREE.Mesh(new THREE.OctahedronGeometry(0.02, 0), gemMat('#bfe6ff')); ctr.position.set(-0.11, 0.025, 0); g.add(ctr);
    return g;
  },
  necklace(m) {
    const g = new THREE.Group();
    const mat = std(m.color, { r: 0.35 });
    const bead = new THREE.SphereGeometry(0.012, 8, 6);
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2;
      const b = new THREE.Mesh(bead, mat);
      b.position.set(Math.cos(a) * 0.12, 0.012, Math.sin(a) * 0.09 + (Math.sin(a) > 0 ? Math.sin(a) * 0.03 : 0)); g.add(b);
    }
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), mat); drop.position.set(0, 0.02, 0.13); g.add(drop);
    return g;
  },
  pearl(m) {
    const g = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), std('#e8dccd', { side: THREE.DoubleSide, r: 0.35, m: 0.2 }));
    shell.scale.set(1.2, 0.5, 1); shell.rotation.x = Math.PI; shell.position.y = 0.05; g.add(shell);
    const p = new THREE.Mesh(new THREE.SphereGeometry(m.big ? 0.042 : 0.034, 20, 14), std(m.color, { r: 0.12, m: 0.35, e: m.big ? '#202235' : '#3a3630', ei: 0.4 }));
    p.position.y = 0.045; g.add(p);
    return g;
  },
  compass(m) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.085, 0.03, 28), metal(m.metal)); body.position.y = 0.016; g.add(body);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.068, 28), std('#f3ecd8', { r: 0.6 })); face.rotation.x = -Math.PI / 2; face.position.y = 0.032; g.add(face);
    const needle = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.06, 4), std('#a32a1e')); needle.rotation.x = Math.PI / 2; needle.position.set(0, 0.035, -0.025); g.add(needle);
    const needle2 = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.06, 4), std('#2a2a2a')); needle2.rotation.x = -Math.PI / 2; needle2.position.set(0, 0.035, 0.025); g.add(needle2);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.07, 28), std('#ffffff', { t: true, op: 0.18, r: 0.02 })); glass.rotation.x = -Math.PI / 2; glass.position.y = 0.036; g.add(glass);
    g.rotation.x = 0.12;
    return g;
  },
  watch(m) {
    const g = B.compass(m);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 6, 14), metal(m.metal)); ring.position.set(0, 0.016, -0.1); ring.rotation.x = Math.PI / 2; g.add(ring);
    const chain = new THREE.Mesh(bentTube([[0, 0.01, -0.11], [0.08, 0.01, -0.16], [0.16, 0.01, -0.1]], 0.004, 0.004, 4, { segs: 8 }), metal(m.metal)); g.add(chain);
    return g;
  },
  brooch(m) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 8, 24), metal(m.metal)); base.rotation.x = Math.PI / 2; base.position.y = 0.014; g.add(base);
    const st = new THREE.Mesh(new THREE.SphereGeometry(0.035, 14, 10), gemMat(m.gem)); st.scale.y = 0.55; st.position.y = 0.02; g.add(st);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const b = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 4), metal(m.metal)); b.position.set(Math.cos(a) * 0.06, 0.016, Math.sin(a) * 0.06); g.add(b); }
    return g;
  },
  horseshoe(m) {
    const g = new THREE.Group();
    const hs = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.018, 8, 24, Math.PI * 1.35), std(m.metal, { r: 0.45, m: 0.9 }));
    hs.rotation.x = -Math.PI / 2; hs.rotation.z = -Math.PI * 0.175 + Math.PI / 2; hs.position.y = 0.015; hs.scale.set(1, 1.15, 0.6); g.add(hs);
    return g;
  },
  lyre(m) {
    const g = new THREE.Group();
    const mat = metal(m.metal);
    const s = new THREE.Shape();
    s.moveTo(-0.02, 0); s.bezierCurveTo(-0.14, 0.04, -0.12, 0.16, -0.08, 0.24); s.lineTo(-0.065, 0.24); s.bezierCurveTo(-0.1, 0.16, -0.11, 0.06, -0.0, 0.03);
    s.bezierCurveTo(0.11, 0.06, 0.1, 0.16, 0.065, 0.24); s.lineTo(0.08, 0.24); s.bezierCurveTo(0.12, 0.16, 0.14, 0.04, 0.02, 0);
    const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.015, bevelEnabled: false }), mat);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.18, 6), mat); bar.rotation.z = Math.PI / 2; bar.position.set(0, 0.235, 0.008);
    const v = new THREE.Group(); v.add(frame, bar);
    for (let i = 0; i < 5; i++) {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 0.2, 3), std('#f4f0e0', { m: 0.6, r: 0.3 }));
      st.position.set(-0.03 + i * 0.015, 0.135, 0.008); v.add(st);
    }
    v.rotation.x = -Math.PI / 2 + 0.35; v.position.y = 0.04; v.position.z = -0.1;
    g.add(v);
    return g;
  },
};

// 多数の部品を、マテリアルごとに1つのメッシュへまとめる（描画コール削減）
function flatten(root) {
  root.updateMatrixWorld(true);
  const byMat = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (mats.length > 1) { const k = 'multi' + o.uuid; byMat.set(k, { mat: o.material, geos: [o.geometry.clone().applyMatrix4(o.matrixWorld)], multi: true }); return; }
    const k = mats[0].uuid;
    if (!byMat.has(k)) byMat.set(k, { mat: mats[0], geos: [] });
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    byMat.get(k).geos.push(g);
  });
  const out = new THREE.Group();
  for (const { mat, geos, multi } of byMat.values()) {
    const geo = multi ? geos[0] : mergeGeometries(geos);
    out.add(new THREE.Mesh(geo, mat));
    if (!multi) geos.forEach((g) => g.dispose());
  }
  return out;
}

export function buildItemModel(def) {
  const fn = B[def.model.type];
  const raw = fn ? fn(def.model) : new THREE.Mesh(new THREE.SphereGeometry(0.1), std('#ff00ff'));
  const g = flatten(raw);
  raw.traverse((o) => o.geometry?.dispose());
  const wrap = new THREE.Group();
  wrap.add(g);
  // 発見しやすいよう少し大きめに表示（宝物はさらに大きく）
  const s = def.category === 'treasure' ? 2.2 : def.category === 'special' ? 1.9 : 1.7;
  wrap.scale.setScalar(s);
  return wrap;
}

export function disposeObject(o) {
  o.traverse((c) => { c.geometry?.dispose(); if (c.material) (Array.isArray(c.material) ? c.material : [c.material]).forEach((m) => m.dispose()); });
}
