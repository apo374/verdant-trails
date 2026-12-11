// ============================================================
//  ランドマーク・小物（灯台、納屋、柵、ベンチ、古木など）
// ============================================================
import * as THREE from '../../vendor/three.module.js?v=20261211-223232';
import { mulberry32 } from './noise.js?v=20261211-223232';
import { bentTube, foliageCards, mergeGeometries, addWind } from './geo.js?v=20261211-223232';
import { barkTexture, leafClusterTexture, woodTexture, hayTexture } from './textures.js?v=20261211-223232';

function bigTreeGroup(seed, tint, uniforms, hollow = false, bare = false) {
  const rnd = mulberry32(seed);
  const g = new THREE.Group();
  const H = 9;
  const parts = [bentTube([[0, -0.6, 0], [0.3, 3, 0.2], [-0.2, 6, 0], [0.2, H, 0]], 1.25, 0.5, 12, { flare: 8, segs: 10, vRepeat: 4, uRepeat: 2 })];
  const ends = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + rnd() * 0.4, y0 = 5 + rnd() * 3.5, L = 5 + rnd() * 3;
    const end = [Math.cos(a) * L, y0 + L * 0.5, Math.sin(a) * L];
    ends.push(end);
    parts.push(bentTube([[0, y0, 0], [Math.cos(a) * L * 0.45, y0 + L * 0.35, Math.sin(a) * L * 0.45], end], 0.38, 0.08, 6, { segs: 5 }));
  }
  // 根
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rnd() * 0.3;
    parts.push(bentTube([[0, 1.2, 0], [Math.cos(a) * 1.6, 0.4, Math.sin(a) * 1.6], [Math.cos(a) * 3.0, -0.2, Math.sin(a) * 3.0]], 0.42, 0.08, 6, { segs: 4 }));
  }
  const trunkMat = new THREE.MeshLambertMaterial({ map: barkTexture('#5a4a3a') });
  g.add(new THREE.Mesh(mergeGeometries(parts), trunkMat));
  if (hollow) {
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.55, 12), new THREE.MeshBasicMaterial({ color: '#120c06' }));
    hole.scale.set(0.8, 1.3, 1); hole.position.set(0, 1.2, 1.36); hole.rotation.x = -0.1;
    g.add(hole);
  }
  const centers = [];
  for (const e of ends) for (let k = 0; k < 5; k++) centers.push({ x: e[0] + (rnd() - 0.5) * 4, y: e[1] + (rnd() - 0.3) * 2.5, z: e[2] + (rnd() - 0.5) * 4, size: 4.2, cards: 3 });
  for (let k = 0; k < 8; k++) centers.push({ x: (rnd() - 0.5) * 6, y: H + 3 + rnd() * 2, z: (rnd() - 0.5) * 6, size: 4.6, cards: 3 });
  const fol = foliageCards(centers, rnd, { cx: 0, cy: H + 1.5, cz: 0, bottom: H - 2, top: H + 6 });
  const fm = new THREE.MeshLambertMaterial({ map: leafClusterTexture('broad'), color: tint, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true });
  addWind(fm, uniforms, { strength: 0.08, heightScale: 0.08, freq: 0.9, instanced: false });
  if (!bare) g.add(new THREE.Mesh(fol, fm));
  return g;
}

function benchGroup() {
  const g = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({ map: woodTexture('#7a5a3c') });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.07, 0.45), wood); seat.position.y = 0.46; g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.32, 0.05), wood); back.position.set(0, 0.8, -0.22); back.rotation.x = -0.12; g.add(back);
  for (const x of [-0.75, 0.75]) for (const z of [-0.18, 0.18]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.46, 0.07), wood); leg.position.set(x, 0.23, z); g.add(leg);
  }
  return g;
}

function lighthouseGroup() {
  const g = new THREE.Group();
  const H = 14;
  const prof = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10; prof.push(new THREE.Vector2(2.1 - t * 0.75, t * H)); }
  const towerGeo = new THREE.LatheGeometry(prof, 24);
  // 赤白の帯を頂点カラーで
  const p = towerGeo.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const band = Math.floor(y / 3.5) % 2 === 1;
    const c = band ? [0.72, 0.16, 0.14] : [0.95, 0.94, 0.9];
    col.set(c, i * 3);
  }
  towerGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.add(new THREE.Mesh(towerGeo, new THREE.MeshLambertMaterial({ vertexColors: true })));
  const dark = new THREE.MeshLambertMaterial({ color: '#2b2f33' });
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.25, 24), dark); gallery.position.y = H; g.add(gallery);
  const rail = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.04, 4, 32), dark); rail.rotation.x = Math.PI / 2; rail.position.y = H + 0.8; g.add(rail);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 1.6, 12), new THREE.MeshLambertMaterial({ color: '#fff3c4', emissive: '#7a6a3a', transparent: true, opacity: 0.8 }));
  glass.position.y = H + 0.95; g.add(glass);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.25, 1.3, 16), new THREE.MeshLambertMaterial({ color: '#7a1f1a' })); roof.position.y = H + 2.4; g.add(roof);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.8), new THREE.MeshLambertMaterial({ color: '#3a2a1c' }));
  door.position.set(0, 0.95, 2.08); g.add(door);
  return g;
}

function barnGroup() {
  const g = new THREE.Group();
  const W = 10, D = 14, H = 4.2;
  const wall = new THREE.MeshLambertMaterial({ map: woodTexture('#8a3a2a') });
  const wtex = wall.map.clone(); wtex.repeat.set(3, 1); wtex.needsUpdate = true; wall.map = wtex;
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), wall); body.position.y = H / 2; g.add(body);
  // 切妻屋根
  const shape = new THREE.Shape();
  shape.moveTo(-W / 2 - 0.4, 0); shape.lineTo(0, 3.2); shape.lineTo(W / 2 + 0.4, 0); shape.lineTo(-W / 2 - 0.4, 0);
  const gable = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: D - 0.02, bevelEnabled: false }), wall);
  gable.position.set(0, H, -D / 2 + 0.01); g.add(gable);
  const roofMat = new THREE.MeshLambertMaterial({ color: '#4a4440', side: THREE.DoubleSide });
  const slope = Math.hypot(W / 2 + 0.6, 3.3);
  for (const s of [-1, 1]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(slope, 0.15, D + 0.8), roofMat);
    r.position.set(s * (W / 4 + 0.1), H + 1.65, 0);
    r.rotation.z = -s * Math.atan2(3.3, W / 2 + 0.6);
    g.add(r);
  }
  const trim = new THREE.MeshLambertMaterial({ color: '#f1ebe0' });
  const door = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.2), new THREE.MeshLambertMaterial({ color: '#5a2a1e' }));
  door.position.set(0, 1.6, D / 2 + 0.01); g.add(door);
  for (const [w, h, x, y] of [[3.6, 0.15, 0, 3.25], [0.15, 3.2, -1.75, 1.6], [0.15, 3.2, 1.75, 1.6]]) {
    const t = new THREE.Mesh(new THREE.PlaneGeometry(w, h), trim); t.position.set(x, y, D / 2 + 0.02); g.add(t);
  }
  const x1 = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.14), trim); x1.position.set(0, 1.6, D / 2 + 0.03); x1.rotation.z = Math.atan2(3.2, 3.4); g.add(x1);
  const x2 = x1.clone(); x2.rotation.z = -x1.rotation.z; g.add(x2);
  return { group: g, size: [W, D] };
}

function hayBaleMesh() {
  const t = hayTexture();
  const side = new THREE.MeshLambertMaterial({ map: t });
  const capTex = t.clone(); capTex.needsUpdate = true;
  const cap = new THREE.MeshLambertMaterial({ map: capTex, color: '#e0c98a' });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.2, 20, 1), [side, cap, cap]);
  m.rotation.z = Math.PI / 2; m.position.y = 0.72;
  const g = new THREE.Group(); g.add(m);
  return g;
}

export class Props {
  constructor(scene, recipe, terrain, stage, colliders, windUniforms) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    const wood = new THREE.MeshLambertMaterial({ map: woodTexture('#8a6e4c') });
    this.fenceGeos = [];
    const list = [...recipe.props, ...(stage.props || [])];
    const H = (x, z) => terrain.heightAt(x, z);
    const place = (obj, x, z, rot = 0, sink = 0) => { obj.position.set(x, H(x, z) - sink, z); obj.rotation.y = rot; this.group.add(obj); return obj; };
    for (const p of list) {
      let x = p.x, z = p.z;
      if (p.at) { const L = recipe.landmarks[p.at]; x = L[0] + (p.offset?.[0] || 0); z = L[1] + (p.offset?.[1] || 0); }
      switch (p.type) {
        case 'bigTree': place(bigTreeGroup(77, '#6f8e3c', windUniforms, true, !!stage.season?.bareBroadleaf), x, z, 0.3, 0.2); colliders.addCircle(x, z, 2.2); break;
        case 'loneTree': place(bigTreeGroup(91, '#86a248', windUniforms, false, !!stage.season?.bareBroadleaf), x, z, 1.1, 0.2); colliders.addCircle(x, z, 2.0); break;
        case 'bench': place(benchGroup(), x, z, p.rot || 0); colliders.addCircle(x, z, 0.8); break;
        case 'lighthouse': place(lighthouseGroup(), x, z, 0, 0.3); colliders.addCircle(x, z, 2.6); break;
        case 'barn': {
          const { group, size } = barnGroup();
          place(group, x, z, p.rot || 0, 0.1);
          const c = Math.cos(p.rot || 0), s = Math.sin(p.rot || 0);
          const hw = size[0] / 2, hd = size[1] / 2;
          const corners = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]);
          for (let i = 0; i < 4; i++) colliders.addSegment(...corners[i], ...corners[(i + 1) % 4], 0.3);
          break;
        }
        case 'hayBale': place(hayBaleMesh(), x, z, p.rot || 0); colliders.addCircle(x, z, 0.9); break;
        case 'fence': this._fence(p.a, p.b, wood, terrain); colliders.addSegment(p.a[0], p.a[1], p.b[0], p.b[1], 0.25); break;
        case 'stump': {
          const st = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.95, 0.8, 12), new THREE.MeshLambertMaterial({ map: barkTexture('#5c4a36') }));
          const top = new THREE.Mesh(new THREE.CircleGeometry(0.7, 12), new THREE.MeshLambertMaterial({ color: '#a88a62' }));
          top.rotation.x = -Math.PI / 2; top.position.y = 0.4; st.add(top);
          st.position.y = 0.3;
          const gg = new THREE.Group(); gg.add(st); place(gg, x, z); colliders.addCircle(x, z, 0.9); break;
        }
        case 'driftlog': {
          const log = new THREE.Mesh(bentTube([[-2.5, 0.2, 0], [0, 0.35, 0.3], [2.6, 0.25, -0.2]], 0.32, 0.2, 8, { segs: 6 }), new THREE.MeshLambertMaterial({ map: barkTexture('#9c9284') }));
          const gg = new THREE.Group(); gg.add(log); place(gg, x, z, 0.6); colliders.addSegment(x - 2.2, z + 1.2, x + 2.2, z - 1.2, 0.4); break;
        }
        case 'field': if (!stage.season?.snow) this._field(x, z, terrain); break;
        case 'bridge': this._bridge(p.bridge, terrain, colliders, !!stage.season?.snow); break;
        default: break;
      }
    }
    // 柵は1つのメッシュにまとめて描画コールを減らす
    if (this.fenceGeos.length) {
      const merged = mergeGeometries(this.fenceGeos);
      this.fenceGeos.forEach((g) => g.dispose());
      this.group.add(new THREE.Mesh(merged, wood));
    }
  }

  _fence(a, b, wood, terrain) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.round(len / 3));
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const postG = new THREE.CylinderGeometry(0.07, 0.08, 1.3, 6);
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
      this.fenceGeos.push(postG.clone().translate(x, terrain.heightAt(x, z) + 0.6, z));
      if (i < n) {
        const t2 = (i + 1) / n, x2 = a[0] + (b[0] - a[0]) * t2, z2 = a[1] + (b[1] - a[1]) * t2;
        const y1 = terrain.heightAt(x, z), y2 = terrain.heightAt(x2, z2);
        for (const hh of [0.55, 1.0]) {
          const seg = Math.hypot(x2 - x, z2 - z, y2 - y1);
          const rail = new THREE.Object3D();
          rail.position.set((x + x2) / 2, (y1 + y2) / 2 + hh, (z + z2) / 2);
          rail.rotation.order = 'YZX';
          rail.rotation.y = -ang; rail.rotation.z = Math.atan2(y2 - y1, Math.hypot(x2 - x, z2 - z));
          rail.updateMatrix();
          this.fenceGeos.push(new THREE.BoxGeometry(seg, 0.08, 0.05).applyMatrix4(rail.matrix));
        }
      }
    }
  }

  // 木の橋：板張りの床（ゆるいアーチ）、側桁、手すり、橋脚
  _bridge(b, terrain, colliders, snowy) {
    const dx = b.bx - b.ax, dz = b.bz - b.az, L = Math.hypot(dx, dz);
    const ux = dx / L, uz = dz / L, lx = -uz, lz = ux; // 長さ方向・横方向
    const yAt = (t) => b.y0 + (b.y1 - b.y0) * t + b.arch * Math.sin(Math.PI * t);
    const P = (t, lat, dy = 0) => new THREE.Vector3(b.ax + ux * L * t + lx * lat, yAt(t) + dy, b.az + uz * L * t + lz * lat);
    const ang = Math.atan2(uz, ux);
    const geos = [], dark = [];
    // 床板
    const n = Math.ceil(L / 0.34);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, t2 = Math.min(1, t + 0.01), t1 = Math.max(0, t - 0.01);
      const slope = Math.atan2(yAt(t2) - yAt(t1), (t2 - t1) * L);
      const o = new THREE.Object3D();
      o.position.copy(P(t, 0, -0.06));
      o.rotation.order = 'YZX'; o.rotation.y = -ang; o.rotation.z = slope;
      o.updateMatrix();
      const w = b.width * (0.98 + ((i * 37) % 5) * 0.006);
      geos.push(new THREE.BoxGeometry(0.31, 0.09, w).applyMatrix4(o.matrix));
    }
    const curve = (lat, dy, steps = 16) => { const pts = []; for (let i = 0; i <= steps; i++) pts.push(P(i / steps, lat, dy).toArray()); return pts; };
    // 側桁
    for (const sd of [-1, 1]) dark.push(bentTube(curve(sd * (b.width / 2 - 0.05), -0.22), 0.13, 0.13, 6, { segs: 20 }));
    // 手すりと支柱
    const posts = Math.max(4, Math.round(L / 2.4));
    for (const sd of [-1, 1]) {
      const lat = sd * (b.width / 2 + 0.02);
      geos.push(bentTube(curve(lat, 1.0), 0.05, 0.05, 6, { segs: 20 }));
      geos.push(bentTube(curve(lat, 0.55), 0.035, 0.035, 5, { segs: 20 }));
      for (let i = 0; i <= posts; i++) {
        const p = P(i / posts, lat, 0);
        geos.push(new THREE.CylinderGeometry(0.065, 0.075, 1.12, 7).translate(p.x, p.y + 0.5, p.z));
      }
      // 手すりは衝突判定にする（両端は入り口として開けておく）
      const segs = 8;
      for (let i = 0; i < segs; i++) {
        const t0 = 0.05 + (0.9 * i) / segs, t1 = 0.05 + (0.9 * (i + 1)) / segs;
        const a = P(t0, lat), c = P(t1, lat);
        colliders.addSegment(a.x, a.z, c.x, c.z, 0.15);
      }
    }
    // 橋脚（川の中）
    for (const t of [0.3, 0.7]) for (const sd of [-1, 1]) {
      const p = P(t, sd * (b.width / 2 - 0.25), -0.25);
      const bed = terrain.heightAt(p.x, p.z) - 0.4;
      const h = p.y - bed;
      dark.push(new THREE.CylinderGeometry(0.16, 0.2, h, 8).translate(p.x, bed + h / 2, p.z));
    }
    const wood = new THREE.MeshLambertMaterial({ map: woodTexture('#8f7150') });
    const woodDark = new THREE.MeshLambertMaterial({ map: woodTexture('#5e4630') });
    this.group.add(new THREE.Mesh(mergeGeometries(geos), wood), new THREE.Mesh(mergeGeometries(dark), woodDark));
    geos.forEach((g) => g.dispose()); dark.forEach((g) => g.dispose());
    if (snowy) {
      // 冬は床と手すりにうっすら雪
      const sn = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.98, b.width * 0.8, 24, 1), new THREE.MeshLambertMaterial({ color: '#eef2f6', transparent: true, opacity: 0.75 }));
      const pp = sn.geometry.attributes.position;
      for (let i = 0; i < pp.count; i++) { const t = (pp.getX(i) + L * 0.49) / L; pp.setZ(i, -(yAt(t) + 0.0) ); }
      sn.geometry.rotateX(Math.PI / 2);
      sn.position.set(b.ax, 0.01, b.az); sn.rotation.y = -ang;
      sn.geometry.translate(L * 0.5, 0, 0);
      this.group.add(sn);
    }
  }

  _field(x, z, terrain) {
    const leafM = new THREE.MeshLambertMaterial({ color: '#4f8a34', side: THREE.DoubleSide });
    const g = new THREE.ConeGeometry(0.12, 0.35, 4, 1, true);
    const rows = [];
    for (let r = -7; r <= 7; r += 1.4) for (let c = -10; c <= 10; c += 0.7) rows.push([c, r]);
    const im = new THREE.InstancedMesh(g, leafM, rows.length);
    const m = new THREE.Matrix4(), cs = Math.cos(0.3), sn = Math.sin(0.3);
    rows.forEach(([c, r], i) => {
      const wx = x + c * cs - r * sn, wz = z + c * sn + r * cs;
      m.makeRotationY(i * 1.7); m.setPosition(wx, terrain.heightAt(wx, wz) + 0.15, wz);
      im.setMatrixAt(i, m);
    });
    this.group.add(im);
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((o) => { o.geometry?.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose()); });
  }
}
