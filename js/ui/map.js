// ============================================================
//  地図：ステージの地形から地図画像を作り、ミニマップと全体地図を描く
//  （アイテムの位置は表示しない）
// ============================================================
import { WORLD } from '../config.js?v=20261211-223232';
import { clamp } from '../world/noise.js?v=20261211-223232';

const PROP_LABELS = { lighthouse: '灯台', barn: '納屋', bigTree: '古木', loneTree: '一本木' };

export class StageMap {
  constructor(world, stage) {
    this.world = world;
    this.size = 512;
    this.half = WORLD.size / 2;
    this.canvas = this._build(world, stage);
    this.markers = this._markers(world, stage);
  }

  // 世界座標 → 地図画像の画素
  px(x) { return ((x + this.half) / WORLD.size) * this.size; }

  _build(world, stage) {
    const S = this.size, c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    const t = world.terrain, r = world.recipe;
    // 地面の色（ゲーム内の地面テクスチャをそのまま縮小）
    if (t.groundCanvas) g.drawImage(t.groundCanvas, 0, 0, S, S);
    // 陰影と水面
    const N = 256, img = g.getImageData(0, 0, S, S), k = S / N;
    const water = stage.season && stage.season.frozenPond ? [205, 222, 232] : [70, 128, 160];
    const sea = stage.season && stage.season.snow ? [60, 100, 128] : [52, 118, 164];
    const lim = WORLD.playRadius;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = -this.half + ((i + 0.5) / N) * WORLD.size, z = -this.half + ((j + 0.5) / N) * WORLD.size;
      const h = t.heightAt(x, z);
      const [gx, gz] = t.gradAt(x, z);
      const shade = clamp(1 + (-gx * 0.7 - gz * 0.7) * 0.45, 0.6, 1.3);
      const wl = r.waterLevelAt(x, z);
      const depth = wl - h;
      const out = Math.abs(x) > lim || Math.abs(z) > lim;
      for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) {
        const p = ((j * k + dy) * S + (i * k + dx)) * 4;
        let R = img.data[p] * shade, G = img.data[p + 1] * shade, B = img.data[p + 2] * shade;
        if (wl > -1e5 && depth > 0.05) {
          const col = r.shore ? sea : water;
          const a = clamp(0.55 + depth * 0.12, 0.55, 0.92);
          R = R * (1 - a) + col[0] * a; G = G * (1 - a) + col[1] * a; B = B * (1 - a) + col[2] * a;
        }
        if (out) { R *= 0.55; G *= 0.55; B *= 0.6; }
        img.data[p] = R; img.data[p + 1] = G; img.data[p + 2] = B;
      }
    }
    g.putImageData(img, 0, 0);
    // 道をはっきりさせる
    g.lineJoin = g.lineCap = 'round';
    for (const p of r.pathList) {
      g.beginPath();
      p.pts.forEach(([x, z], i) => (i ? g.lineTo(this.px(x), this.px(z)) : g.moveTo(this.px(x), this.px(z))));
      g.strokeStyle = 'rgba(250,240,215,0.75)'; g.lineWidth = p.main ? 3 : 2; g.setLineDash(p.main ? [] : [5, 4]); g.stroke();
    }
    g.setLineDash([]);
    // 橋
    for (const b of r.bridges || []) {
      g.beginPath(); g.moveTo(this.px(b.ax), this.px(b.az)); g.lineTo(this.px(b.bx), this.px(b.bz));
      g.strokeStyle = '#3a2716'; g.lineWidth = 7; g.stroke();
      g.strokeStyle = '#b08a5a'; g.lineWidth = 4.5; g.stroke();
    }
    // 移動できる範囲の枠
    g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1;
    g.strokeRect(this.px(-lim), this.px(-lim), this.px(lim) - this.px(-lim), this.px(lim) - this.px(-lim));
    return c;
  }

  _markers(world, stage) {
    const r = world.recipe, m = [];
    for (const v of r.viewpoints || []) m.push({ x: v.x, z: v.z, label: v.name, icon: '★' });
    for (const p of [...r.props, ...(stage.props || [])]) {
      if (!PROP_LABELS[p.type]) continue;
      let x = p.x, z = p.z;
      if (p.at) { const L = r.landmarks[p.at]; x = L[0]; z = L[1]; }
      if (m.some((q) => Math.hypot(q.x - x, q.z - z) < 15)) continue; // 展望スポットと重なる目印は省く
      m.push({ x, z, label: PROP_LABELS[p.type], icon: '◆' });
    }
    for (const w of r.water) {
      if (w.type === 'pond') m.push({ x: w.x, z: w.z, label: stage.season && stage.season.frozenPond ? '凍った池' : '池', icon: '●' });
      if (w.type === 'river') m.push({ x: w.rx(w.fallZ), z: w.fallZ, label: '滝', icon: '◆' });
    }
    for (const b of r.bridges || []) m.push({ x: b.cx, z: b.cz, label: '橋', icon: '◆' });
    if (r.landmarks.ford) m.push({ x: r.landmarks.ford[0], z: r.landmarks.ford[1], label: '浅瀬', icon: '●' });
    if (r.landmarks.tidepool) m.push({ x: r.landmarks.tidepool[0], z: r.landmarks.tidepool[1], label: '潮だまり', icon: '●' });
    if (r.landmarks.field) m.push({ x: r.landmarks.field[0], z: r.landmarks.field[1], label: '畑', icon: '●' });
    m.push({ x: r.start.x, z: r.start.z, label: 'スタート', icon: '⚑' });
    return m;
  }

  // ミニマップ：自分を中心に、進行方向（視線）を上にして描く
  drawMini(ctx, W, pos, heading, radius = 70) {
    const s = this.size / WORLD.size; // 1mあたりの画素
    const scale = (W / 2) / (radius * s);
    ctx.save();
    ctx.clearRect(0, 0, W, W);
    ctx.beginPath(); ctx.arc(W / 2, W / 2, W / 2, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#1a2219'; ctx.fillRect(0, 0, W, W);
    ctx.translate(W / 2, W / 2);
    ctx.rotate(heading);
    ctx.scale(scale, scale);
    ctx.translate(-this.px(pos.x), -this.px(pos.z));
    ctx.drawImage(this.canvas, 0, 0);
    ctx.restore();
    // 目印（回転しない文字）
    ctx.save();
    ctx.font = `${Math.round(W * 0.1)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const cs = Math.cos(heading), sn = Math.sin(heading);
    for (const mk of this.markers) {
      const dx = (mk.x - pos.x) * s * scale, dz = (mk.z - pos.z) * s * scale;
      const x = W / 2 + dx * cs - dz * sn, y = W / 2 + dx * sn + dz * cs;
      if (Math.hypot(x - W / 2, y - W / 2) > W / 2 - 6) continue;
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillText(mk.icon, x + 1, y + 1);
      ctx.fillStyle = '#ffe7b0'; ctx.fillText(mk.icon, x, y);
    }
    ctx.restore();
  }

  // 全体地図：北が上
  drawFull(ctx, W, H, pos, yaw) {
    ctx.clearRect(0, 0, W, H);
    const side = Math.min(W, H);
    const ox = (W - side) / 2, oy = (H - side) / 2, f = side / this.size;
    ctx.drawImage(this.canvas, ox, oy, side, side);
    const to = (x, z) => [ox + this.px(x) * f, oy + this.px(z) * f];
    ctx.textBaseline = 'middle';
    const fs = Math.max(11, Math.round(side * 0.028));
    for (const mk of this.markers) {
      const [x, y] = to(mk.x, mk.z);
      ctx.font = `${fs}px sans-serif`; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillText(mk.icon, x + 1, y + 1);
      ctx.fillStyle = '#ffe7b0'; ctx.fillText(mk.icon, x, y);
      ctx.font = `${Math.round(fs * 0.9)}px "Hiragino Mincho ProN", "Yu Mincho", serif`; ctx.textAlign = 'left';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,24,18,0.75)'; ctx.strokeText(mk.label, x + fs * 0.7, y);
      ctx.fillStyle = '#f3efe4'; ctx.fillText(mk.label, x + fs * 0.7, y);
    }
    // 自分の位置と向き
    const [px, py] = to(pos.x, pos.z), r = Math.max(9, side * 0.022);
    ctx.save();
    ctx.translate(px, py); ctx.rotate(-yaw);
    ctx.beginPath(); ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,231,176,0.22)'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -r * 1.4); ctx.lineTo(r, r); ctx.lineTo(0, r * 0.45); ctx.lineTo(-r, r); ctx.closePath();
    ctx.fillStyle = '#ffd36b'; ctx.strokeStyle = '#2a1e10'; ctx.lineWidth = 2; ctx.fill(); ctx.stroke();
    ctx.restore();
    // 方位
    ctx.font = `${fs}px serif`; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(243,239,228,0.85)';
    ctx.fillText('N', ox + side - fs, oy + fs * 1.2);
  }
}
