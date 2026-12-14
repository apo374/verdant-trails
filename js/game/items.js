// ============================================================
//  アイテム管理：配置ルールの解決・3D表示・近接判定・取得
// ============================================================
import * as THREE from '../../vendor/three.module.js?v=20261214-215635';
import { ITEMS, WORLD } from '../config.js?v=20261214-215635';
import { ITEM_MAP } from '../data/items.js?v=20261214-215635';
import { mulberry32, clamp } from '../world/noise.js?v=20261214-215635';
import { buildItemModel, disposeObject } from '../world/itemModels.js?v=20261214-215635';
import { sparkleTexture } from '../world/textures.js?v=20261214-215635';
import { collection } from './collection.js?v=20261214-215635';
import { saveManager } from '../core/save.js?v=20261214-215635';

const SPARKLE_DIST = { COMMON: 60, UNCOMMON: 52, RARE: 42, LEGENDARY: 36 };

export class ItemManager {
  constructor(scene, world, stage) {
    this.scene = scene; this.world = world; this.stage = stage;
    this.items = [];
    this.group = new THREE.Group();
    scene.add(this.group);
    this.models = new Map();
    this.time = 0;
    this._spawn();
  }

  _spawn() {
    const { recipe, terrain, vegetation, colliders } = this.world;
    const stage = this.stage;
    const rnd = mulberry32((Date.now() & 0xffffff) ^ stage.seed);
    const placed = [];
    const lim = WORLD.playRadius - 8;
    const golden = saveManager.data.horse.goldenApples;
    const okSpacing = (x, z) => placed.every((p) => Math.hypot(p.x - x, p.z - z) > 3.2);
    const depthAt = (x, z) => recipe.waterLevelAt(x, z) - terrain.heightAt(x, z);
    const valid = (x, z, def, opt = {}) => {
      if (Math.abs(x) > lim || Math.abs(z) > lim) return false;
      if (terrain.slopeAt(x, z) > 0.85) return false;
      const dep = depthAt(x, z);
      if (opt.water) { if (dep < 0.2 || dep > 2.5) return false; }
      else if (dep > (opt.allowShallow ? 0.5 : 0.08)) return false;
      if (colliders.nearestDist(x, z) < 0.35) return false;
      if (!okSpacing(x, z)) return false;
      if (!opt.ignoreRarity) {
        const r = ITEMS.rarity[def.rarity];
        const pe = recipe.paths.edgeDist(x, z);
        const pd = pe >= 99 ? 60 : pe;
        if (pd < r.minPathDist || pd > r.maxPathDist) return false;
      }
      return true;
    };
    const pickTree = (type) => {
      const ts = vegetation.trees.filter((t) => (!type || t.type === type) && Math.abs(t.x) < lim && Math.abs(t.z) < lim);
      return ts.length ? ts[(rnd() * ts.length) | 0] : null;
    };
    const candidate = (sp, def) => {
      switch (sp.rule) {
        case 'treeRoot': { const t = pickTree(sp.treeType); if (!t) return null; const a = rnd() * 6.28, r = 0.9 + rnd() * 1.4; return [t.x + Math.cos(a) * r, t.z + Math.sin(a) * r]; }
        case 'rock': {
          const rs = vegetation.rocks.filter((r) => r.scale > 0.5 && Math.abs(r.x) < lim && Math.abs(r.z) < lim);
          if (!rs.length) return null;
          const r = rs[(rnd() * rs.length) | 0], a = rnd() * 6.28, d = r.scale * 0.9 + 0.7;
          return [r.x + Math.cos(a) * d, r.z + Math.sin(a) * d];
        }
        case 'pathside': {
          const p = recipe.pathList[(rnd() * recipe.pathList.length) | 0];
          const i = 1 + ((rnd() * (p.pts.length - 2)) | 0);
          const [x0, z0] = p.pts[i], [x1, z1] = p.pts[i + 1] || p.pts[i - 1];
          const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, side = rnd() < 0.5 ? -1 : 1;
          const off = p.width / 2 + 1.4 + rnd() * 3.5;
          return [x0 - (dz / l) * off * side, z0 + (dx / l) * off * side];
        }
        case 'waterEdge': case 'shallows': {
          if (recipe.river) {
            const z = (rnd() * 2 - 1) * lim, r = recipe.river, side = rnd() < 0.5 ? -1 : 1;
            const off = sp.rule === 'shallows' ? r.hw(z) * (0.55 + rnd() * 0.35) : r.hw(z) + 0.2 + rnd() * 2.6;
            return [r.rx(z) + side * off, z];
          }
          if (recipe.shore) { const z = (rnd() * 2 - 1) * lim; return [recipe.shore(z) - (sp.rule === 'shallows' ? -2 : 1 + rnd() * 3), z]; }
          return [(rnd() * 2 - 1) * lim, (rnd() * 2 - 1) * lim];
        }
        case 'beach': { if (!recipe.shore) return null; const z = (rnd() * 2 - 1) * lim; return [recipe.shore(z) - (3 + rnd() * 26), z]; }
        case 'shoreline': { if (!recipe.shore) return null; const z = (rnd() * 2 - 1) * lim; return [recipe.shore(z) - (rnd() * 3.5 - 0.6), z]; }
        case 'meadow': case 'flowerField': {
          const x = (rnd() * 2 - 1) * lim, z = (rnd() * 2 - 1) * lim;
          if (sp.rule === 'flowerField' && recipe.flowerField(x, z) < 0.45) return null;
          // 季節で草を減らしていても、元の草地を基準に判定する（冬は草の濃さが0.3倍になるため）
          if (sp.rule === 'meadow' && this.world.grass && this.world.grass.densAt(x, z) / (stage.season?.grassDensity || 1) < 0.5) return null;
          return [x, z];
        }
        case 'near': {
          const L = recipe.landmarks[sp.at]; if (!L) return null;
          const a = rnd() * 6.28, r = Math.sqrt(rnd()) * (sp.radius || 10);
          return [L[0] + Math.cos(a) * r, L[1] + Math.sin(a) * r];
        }
        default: return null;
      }
    };

    // 季節：通年の配置（冬に出ないものは除く）＋季節限定の配置
    // 金色のりんごなどの取得記録は配置キーで管理するため、通年の配置は元の番号のままキーを作る
    const season = stage.season?.id || 'spring';
    const entries = stage.spawns.map((sp, si) => ({ sp, prefix: `${stage.id}:${sp.item}:${si}` }));
    (stage.seasonSpawns?.[season] || []).forEach((sp, si) => entries.push({ sp, prefix: `${stage.id}:${season}:${sp.item}:${si}` }));
    entries.forEach(({ sp, prefix }) => {
      const def = ITEM_MAP[sp.item];
      if (!def) return;
      if ((def.noSeason || []).includes(season)) return;
      if (sp.rule === 'fixed') {
        const key = prefix;
        if (def.category === 'treasure' && collection.has(def.id)) return;
        if (def.category === 'special' && golden.includes(key)) return;
        let x, z;
        if (sp.pos) [x, z] = sp.pos; else { const L = recipe.landmarks[sp.at]; if (!L) return; [x, z] = L; }
        x += sp.offset?.[0] || 0; z += sp.offset?.[1] || 0;
        // 障害物に埋まらないよう少しずらす
        for (let k = 0; k < 12 && colliders.nearestDist(x, z) < 0.3; k++) { x += (rnd() - 0.5) * 2; z += (rnd() - 0.5) * 2; }
        placed.push(this._add(def, x, z, key, rnd));
        return;
      }
      const count = sp.count || 1;
      for (let n = 0; n < count; n++) {
        let ok = false;
        for (let tries = 0; tries < 260 && !ok; tries++) {
          const c = candidate(sp, def);
          if (!c) continue;
          const relax = tries > 180; // 見つからない場合はレア度の距離条件を緩める
          const opt = { water: !!sp.water, allowShallow: sp.rule === 'shallows' || sp.rule === 'shoreline' || sp.rule === 'waterEdge', ignoreRarity: relax || sp.rule === 'near' };
          if (valid(c[0], c[1], def, opt)) { placed.push(this._add(def, c[0], c[1], `${prefix}:${n}`, rnd)); ok = true; }
        }
      }
    });
  }

  _model(def) {
    if (!this.models.has(def.id)) this.models.set(def.id, buildItemModel(def));
    return this.models.get(def.id).clone();
  }

  _add(def, x, z, key, rnd) {
    const { terrain, recipe } = this.world;
    const h = terrain.heightAt(x, z);
    const wl = recipe.waterLevelAt(x, z);
    const floats = def.model.type === 'lily';
    const y = floats && wl > h ? wl + 0.01 : h;
    const obj = this._model(def);
    obj.position.set(x, y + 0.01, z);
    obj.rotation.y = rnd() * Math.PI * 2;
    // 地面の傾きに合わせる
    const [gx, gz] = terrain.gradAt(x, z);
    obj.rotation.x = clamp(gz, -0.4, 0.4) * 0.8; obj.rotation.z = -clamp(gx, -0.4, 0.4) * 0.8;
    this.group.add(obj);
    const r = ITEMS.rarity[def.rarity];
    const sm = new THREE.SpriteMaterial({ map: sparkleTexture(), color: r.color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
    const sp = new THREE.Sprite(sm);
    sp.position.set(x, y + 0.95, z);
    sp.scale.setScalar(0.8);
    this.group.add(sp);
    const it = { def, key, x, y, z, obj, sparkle: sp, phase: rnd() * 10, taken: false, base: obj.scale.x };
    this.items.push(it);
    return it;
  }

  // プレイヤーの頭の先付近で一番近いアイテム
  nearest(pos, forward) {
    const hx = pos.x + forward.x * 1.3, hz = pos.z + forward.z * 1.3;
    let best = null, bd = ITEMS.pickupRadius;
    for (const it of this.items) {
      if (it.taken) continue;
      const d = Math.min(Math.hypot(it.x - hx, it.z - hz), Math.hypot(it.x - pos.x, it.z - pos.z) + 0.4);
      if (d < bd) { bd = d; best = it; }
    }
    return best;
  }

  // 近くの未取得アイテム（気配の矢印・耳の向き用）
  nearestWithin(pos, r) {
    let best = null, bd = r;
    for (const it of this.items) {
      if (it.taken) continue;
      const d = Math.hypot(it.x - pos.x, it.z - pos.z);
      if (d < bd) { bd = d; best = it; }
    }
    return best ? { it: best, d: bd } : null;
  }

  take(it) {
    it.taken = true;
    it.anim = 0;
    return it;
  }

  update(dt, camPos) {
    this.time += dt;
    for (const it of this.items) {
      if (it.taken) {
        // 取得時：ふわっと浮いて消える
        it.anim += dt;
        const k = it.anim / 0.6;
        it.obj.position.y = it.y + k * 0.8;
        it.obj.scale.setScalar(it.base * Math.max(0.001, 1 - k));
        it.sparkle.material.opacity = Math.max(0, 1 - k) * 0.9;
        it.sparkle.scale.setScalar(0.5 + k * 1.5);
        if (k >= 1 && !it.removed) { it.removed = true; this.group.remove(it.obj); this.group.remove(it.sparkle); it.sparkle.material.dispose(); }
        continue;
      }
      const d = Math.hypot(it.x - camPos.x, it.z - camPos.z);
      const maxD = SPARKLE_DIST[it.def.rarity] || 30;
      const vis = clamp(1 - (d - maxD * 0.6) / (maxD * 0.4), 0, 1);
      const tw = 0.5 + 0.5 * Math.sin(this.time * 2.4 + it.phase);
      const tw2 = Math.pow(Math.max(0, Math.sin(this.time * 1.1 + it.phase * 2)), 8);
      it.sparkle.material.opacity = Math.min(1, vis * (0.6 + tw * 0.25 + tw2 * 0.5));
      // 遠くても見えるよう、距離に応じて少し大きくする
      it.sparkle.scale.setScalar((1.0 + tw * 0.3 + tw2 * 0.7) * (1 + d / 28));
      it.sparkle.visible = vis > 0.01;
      it.obj.visible = d < 75;
    }
  }

  dispose() {
    this.scene.remove(this.group);
    for (const it of this.items) { if (!it.removed) it.sparkle.material.dispose(); }
    for (const m of this.models.values()) disposeObject(m);
  }
}
