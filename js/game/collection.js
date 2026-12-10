// 図鑑管理（宝物図鑑・自然図鑑）
import { ITEM_MAP, TREASURES, natureItemsOf } from '../data/items.js?v=20261210-182902';
import { STAGES } from '../data/stages.js?v=20261210-182902';
import { saveManager } from '../core/save.js?v=20261210-182902';

class CollectionManager {
  get col() { return saveManager.data.collection; }

  has(id) { return !!this.col[id]; }
  entry(id) { return this.col[id] || null; }

  // 取得を記録。初回なら isNew=true。コンプリートが発生したら通知
  register(id, stageId) {
    const def = ITEM_MAP[id];
    if (!def) return { isNew: false };
    const e = this.col[id];
    let isNew = false;
    if (e) e.count++;
    else { this.col[id] = { count: 1, firstStage: stageId, firstAt: Date.now() }; isNew = true; }
    const res = { isNew, completed: [] };
    if (isNew) {
      const comp = saveManager.data.completions;
      if (def.category === 'treasure' && !comp.treasure && this.treasureProgress().done === TREASURES.length) {
        comp.treasure = true; res.completed.push({ kind: 'treasure', name: '宝物図鑑' });
      }
      const home = def.stage;
      const inNature = def.category === 'nature' || def.nature;
      if (inNature && home && !comp.nature[home]) {
        const p = this.natureProgress(home);
        if (p.done === p.total) {
          comp.nature[home] = true;
          const st = STAGES.find((s) => s.id === home);
          res.completed.push({ kind: 'nature', stage: home, name: `自然図鑑「${st ? st.name : home}」` });
        }
      }
    }
    return res;
  }

  treasureProgress(stageId = null) {
    const list = stageId ? TREASURES.filter((t) => t.stage === stageId) : TREASURES;
    const done = list.filter((t) => this.has(t.id)).length;
    return { done, total: list.length };
  }

  natureProgress(stageId) {
    const list = natureItemsOf(stageId);
    return { done: list.filter((d) => this.has(d.id)).length, total: list.length };
  }

  // ステージ選択画面用：自然＋宝物の総合達成率
  stageProgress(stageId) {
    const n = this.natureProgress(stageId), t = this.treasureProgress(stageId);
    return { nature: n, treasure: t, ratio: (n.done + t.done) / Math.max(1, n.total + t.total) };
  }
}

export const collection = new CollectionManager();
