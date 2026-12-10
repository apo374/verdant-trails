// ============================================================
//  セーブデータ管理（localStorage／バージョン付き／破損時も起動可能）
// ============================================================
import { GAME, STAMINA, DEFAULT_SETTINGS } from '../config.js?v=20261211-005318';

function defaults() {
  return {
    version: GAME.saveVersion,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    horse: {
      name: 'ソレイユ',
      maxStamina: STAMINA.initialMax,
      goldenBonus: 0,       // 金色のりんごによる増加
      distanceBonus: 0,     // 走行距離による増加
      speedBonus: 0,
      affection: 10,
      distance: 0,          // 累計走行距離[m]
      growthSteps: 0,
      goldenApples: [],     // 取得済みの金色のりんご（配置キー）
      feedCount: 0,
    },
    // 図鑑：{ [itemId]: { count, firstStage, firstAt } }
    collection: {},
    completions: { treasure: false, nature: {} },
    stats: { plays: 0, playTime: 0 },
    lastSeason: 'spring',
    settings: { ...DEFAULT_SETTINGS },
  };
}

// 将来のバージョンアップ時の移行処理をここに追加する
const MIGRATIONS = {
  // ver.1 → 2：環境音を大きく、足音を少し小さくした新しい既定値に（自分で変えていない人のみ）
  1: (d) => {
    const s = d.settings || {};
    if (s.ambienceVolume === 0.8) s.ambienceVolume = 1.0;
    if (s.hoofVolume === 0.8) s.hoofVolume = 0.65;
    return d;
  },
};

function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }

// 既定値に保存値を重ねる（型が違う値は捨てる）
function merge(def, val) {
  if (!isObj(val)) return def;
  const out = Array.isArray(def) ? [] : {};
  for (const k of Object.keys(def)) {
    const d = def[k], v = val[k];
    if (v === undefined) out[k] = d;
    else if (isObj(d)) out[k] = merge(d, v);
    else if (Array.isArray(d)) out[k] = Array.isArray(v) ? v.slice() : d;
    else if (typeof d === typeof v && !(typeof v === 'number' && !Number.isFinite(v))) out[k] = v;
    else out[k] = d;
  }
  // 既定値に無いキー（図鑑のアイテムIDなど）も保持
  for (const k of Object.keys(val)) if (!(k in out)) out[k] = val[k];
  return out;
}

class SaveManager {
  constructor() {
    this.data = defaults();
    this.listeners = [];
    this.storageOK = true;
    this._timer = null;
    this.notice = null;
  }

  load() {
    let raw = null;
    try { raw = localStorage.getItem(GAME.saveKey); } catch (e) { this.storageOK = false; }
    if (!raw) { this.data = defaults(); return this.data; }
    try {
      let d = JSON.parse(raw);
      if (!isObj(d)) throw new Error('invalid');
      let v = d.version | 0;
      while (v < GAME.saveVersion) { if (MIGRATIONS[v]) d = MIGRATIONS[v](d); v++; d.version = v; }
      const merged = merge(defaults(), d);
      if (!isObj(merged.collection)) merged.collection = {};
      // 不正な図鑑エントリを除去
      for (const [k, e] of Object.entries(merged.collection)) if (!isObj(e) || typeof e.count !== 'number') delete merged.collection[k];
      merged.version = GAME.saveVersion;
      this.data = merged;
    } catch (e) {
      // 破損データは退避して新規データで起動する
      try { localStorage.setItem(GAME.saveKey + '.corrupt', raw); } catch (_) {}
      this.data = defaults();
      this.notice = 'セーブデータを読み込めなかったため、新しいデータで開始しました。';
    }
    return this.data;
  }

  save() {
    this.data.updatedAt = Date.now();
    try { localStorage.setItem(GAME.saveKey, JSON.stringify(this.data)); this.storageOK = true; }
    catch (e) { this.storageOK = false; }
    this.listeners.forEach((f) => f(this.data));
  }

  // 頻繁な更新（走行距離など）は少し遅らせてまとめて保存
  saveSoon(delay = 1500) {
    if (this._timer) return;
    this._timer = setTimeout(() => { this._timer = null; this.save(); }, delay);
  }

  flush() { if (this._timer) { clearTimeout(this._timer); this._timer = null; } this.save(); }

  reset() {
    const settings = { ...this.data.settings };
    this.data = defaults();
    this.data.settings = settings; // 設定は残す
    this.save();
  }

  onChange(f) { this.listeners.push(f); }
}

export const saveManager = new SaveManager();
