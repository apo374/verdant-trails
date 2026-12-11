// ============================================================
//  UI管理：各画面（ステージ選択・図鑑・愛馬・設定）とHUD・演出
// ============================================================
import { GAME, ITEMS, GROWTH, QUALITY } from '../config.js?v=20261211-223232';
import { STAGES } from '../data/stages.js?v=20261211-223232';
import { ITEM_DEFS, ITEM_MAP, TREASURES, natureItemsOf } from '../data/items.js?v=20261211-223232';
import { collection } from '../game/collection.js?v=20261211-223232';
import { growth } from '../game/growth.js?v=20261211-223232';
import { saveManager } from '../core/save.js?v=20261211-223232';
import { paperDataURL } from '../world/textures.js?v=20261211-223232';
import { AudioManager } from '../core/audio.js?v=20261211-223232';
import { SEASONS, SEASON_ORDER } from '../data/seasons.js?v=20261211-223232';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rarityColor = (r) => ITEMS.rarity[r]?.color || '#ccc';
const stageName = (id) => STAGES.find((s) => s.id === id)?.name || '—';

// ステージカードの既定アート（訪れるとスクリーンショットに置き換わる）
const STAGE_ART = {
  forest: ['#9fc0c8', '#cfe0d8', '#3f5a34', '#25381f', 'trees'],
  stream: ['#8fb8d8', '#d5e6ea', '#4d6f48', '#2f4a33', 'river'],
  coast: ['#6fa6dc', '#dcecf4', '#d9c9a0', '#2f6f9a', 'sea'],
  grassland: ['#7f9fcf', '#f2d9b0', '#8aa24a', '#5f7a32', 'hills'],
};
function artSVG(id, season = 'spring') {
  let [sky1, sky2, g1, g2, kind] = STAGE_ART[id] || STAGE_ART.forest;
  if (season === 'winter') { sky1 = '#a9bccf'; sky2 = '#e6ecf0'; if (kind !== 'sea') g1 = '#e9eef2'; g2 = kind === 'sea' ? '#3f6a86' : '#c9d3db'; }
  if (season === 'summer') { sky1 = '#3f7fd6'; g1 = kind === 'sea' ? g1 : '#5f8f2a'; }
  let fg = '';
  if (kind === 'trees') { for (let i = 0; i < 14; i++) { const x = i * 24 - 10 + (i % 3) * 6, h = 60 + (i * 37) % 40; fg += `<path d="M${x} 200 L${x + 14} ${200 - h} L${x + 28} 200Z" fill="${g2}" opacity="${0.75 + (i % 2) * 0.25}"/>`; } }
  if (kind === 'river') fg = `<path d="M130 200 C120 170 160 150 150 120 C145 105 165 100 160 96 L172 96 C176 104 160 112 168 126 C180 150 150 170 170 200Z" fill="#cfe6ee" opacity=".85"/>`;
  if (kind === 'sea') fg = `<rect x="0" y="118" width="320" height="40" fill="${g2}"/><path d="M0 150 Q80 140 160 152 T320 148 L320 200 L0 200Z" fill="${g1}"/><path d="M250 120 L262 70 L270 70 L280 120Z" fill="#f1ede4"/>`;
  if (kind === 'hills') fg = `<path d="M0 150 Q80 110 160 140 T320 130 L320 200 L0 200Z" fill="${g1}"/><circle cx="210" cy="112" r="14" fill="${g2}"/><rect x="208" y="118" width="3" height="14" fill="#4a3a28"/>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky1}"/><stop offset="1" stop-color="${sky2}"/></linearGradient></defs><rect width="320" height="200" fill="url(#s)"/><path d="M0 130 Q60 90 120 118 T240 108 T320 116 L320 200 L0 200Z" fill="${g1}" opacity=".7"/><path d="M0 150 Q90 130 170 150 T320 146 L320 200 L0 200Z" fill="${g2}" opacity=".6"/>${fg}</svg>`)}`;
}

export class UI {
  constructor(icons) {
    this.icons = icons;
    this.colTab = 'treasure';
    this.colStage = 'forest';
    this.thumbs = {};
    try { this.thumbs = JSON.parse(localStorage.getItem(GAME.saveKey + '.thumbs') || '{}') || {}; } catch (e) { this.thumbs = {}; }
    document.documentElement.style.setProperty('--paper-img', `url(${paperDataURL()})`);
    $('#game-title').textContent = GAME.title;
    $('#game-subtitle').textContent = GAME.subtitle;
    document.title = GAME.title;
    this._bindCollection();
    $('#col-detail').addEventListener('pointerdown', (e) => { if (e.target.id === 'col-detail' || e.target.dataset.close !== undefined) $('#col-detail').classList.add('hidden'); });
  }

  show(id) {
    $$('.screen').forEach((s) => s.classList.toggle('show', s.id === id));
  }
  hideAll() { $$('.screen').forEach((s) => s.classList.remove('show')); }

  // ---------- ローディング ----------
  loading(stage, p, msg) {
    $('#load-stage').textContent = stage ? `${stage.index}　${stage.name}${stage.season && stage.season.id !== 'spring' ? '・' + stage.season.name : ''}` : GAME.title;
    $('#load-msg').textContent = msg || '';
    $('#load-bar').style.width = `${Math.round(p * 100)}%`;
  }

  // ---------- ステージ選択 ----------
  renderStages(onSelect, season = 'spring', onSeason = null) {
    const seg = $('#season-seg');
    seg.innerHTML = SEASON_ORDER.map((id) => `<button data-se="${id}" class="${id === season ? 'on' : ''}">${SEASONS[id].name}</button>`).join('');
    $$('button', seg).forEach((b) => b.addEventListener('click', () => onSeason && onSeason(b.dataset.se)));
    const box = $('#stage-cards');
    box.innerHTML = '';
    for (const st of STAGES) {
      const p = collection.stageProgress(st.id);
      // 各ステージ・季節の見どころを高画質で撮影した画像（img/stages/）。読み込めない場合は簡易な絵
      const art = `img/stages/${st.id}_${season}.jpg`;
      const b = document.createElement('button');
      b.className = 'stage-card';
      b.innerHTML = `<div class="stage-art" style="background-image:url('${art}'), url('${artSVG(st.id, season)}')"></div>
        <div class="stage-info">
          <div class="stage-no">STAGE ${st.index}${season !== 'spring' ? `　${SEASONS[season].name}` : ''}</div>
          <div class="stage-name">${esc(st.name)}</div><div class="stage-en">${st.nameEn}</div>
          <div class="stage-desc">${esc(st.desc)}</div>
          <div class="bar"><i style="width:${Math.round(p.ratio * 100)}%"></i></div>
          <div class="stage-prog"><span>自然 ${p.nature.done}/${p.nature.total}</span><span>宝物 ${p.treasure.done}/${p.treasure.total}</span><span>${Math.round(p.ratio * 100)}%</span></div>
        </div>`;
      b.addEventListener('click', () => onSelect(st));
      box.appendChild(b);
    }
  }

  saveThumb(stageId, url) {
    this.thumbs[stageId] = url;
    try { localStorage.setItem(GAME.saveKey + '.thumbs', JSON.stringify(this.thumbs)); } catch (e) {}
  }

  // ---------- 図鑑 ----------
  _bindCollection() {
    $$('#col-tabs .tab').forEach((t) => t.addEventListener('click', () => { this.colTab = t.dataset.tab; this.renderCollection(); }));
  }

  renderCollection(focusStage = null) {
    if (focusStage) this.colStage = focusStage;
    $$('#col-tabs .tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === this.colTab));
    const sub = $('#col-subtabs');
    const grid = $('#col-grid');
    grid.innerHTML = '';
    let list, prog, title, note;
    if (this.colTab === 'treasure') {
      list = [...TREASURES].sort((a, b) => STAGES.findIndex((s) => s.id === a.stage) - STAGES.findIndex((s) => s.id === b.stage) || ITEMS.rarity[a.rarity].order - ITEMS.rarity[b.rarity].order);
      prog = collection.treasureProgress();
      title = '宝物図鑑';
      sub.innerHTML = STAGES.map((s) => { const p = collection.treasureProgress(s.id); return `<div class="subtab ${p.done === p.total ? 'done' : ''}" style="pointer-events:none">${s.name}<small>${p.done}/${p.total}</small></div>`; }).join('');
      note = 'どのステージで見つけた宝物も、この一冊に記録される。王冠や伝説の品は、道を外れた静かな場所に眠っているという。';
    } else {
      sub.innerHTML = STAGES.map((s) => { const p = collection.natureProgress(s.id); return `<button class="subtab ${s.id === this.colStage ? 'active' : ''} ${p.done === p.total ? 'done' : ''}" data-st="${s.id}">${s.name}<small>${p.done}/${p.total}</small></button>`; }).join('');
      $$('.subtab', sub).forEach((b) => b.addEventListener('click', () => { this.colStage = b.dataset.st; this.renderCollection(); }));
      const byR = (a, b) => ITEMS.rarity[a.rarity].order - ITEMS.rarity[b.rarity].order;
      list = [{ sec: '通年' }, ...natureItemsOf(this.colStage, null).sort(byR), { sec: '夏限定' }, ...natureItemsOf(this.colStage, 'summer').sort(byR), { sec: '冬限定' }, ...natureItemsOf(this.colStage, 'winter').sort(byR)];
      prog = collection.natureProgress(this.colStage);
      title = `自然図鑑・${stageName(this.colStage)}`;
      note = 'ステージごとの草花や木の実、石や貝殻の記録。同じものを何度見つけても、記録は一度だけ。';
    }
    $('#col-prog-title').textContent = title;
    $('#col-prog-num').textContent = `${prog.done} / ${prog.total}`;
    $('#col-prog-bar').style.width = `${(prog.done / prog.total) * 100}%`;
    $('#col-prog-pct').textContent = `${Math.round((prog.done / prog.total) * 100)}%`;
    $('#col-note').textContent = note;
    for (const def of list) {
      if (def.sec) { const h = document.createElement('div'); h.className = 'col-sec'; h.textContent = def.sec; grid.appendChild(h); continue; }
      const known = collection.has(def.id);
      const el = document.createElement('button');
      el.className = `col-item ${known ? '' : 'unknown'} ${known && def.rarity === 'LEGENDARY' ? 'legendary' : ''}`;
      el.innerHTML = `<span class="rd" style="background:${rarityColor(def.rarity)}"></span><img alt=""><span class="nm">${known ? esc(def.name) : '？？？'}</span>`;
      el.addEventListener('click', () => this.showDetail(def));
      grid.appendChild(el);
      // アイコンは順に描画して画面の固まりを防ぐ
      const img = el.querySelector('img');
      const cached = this.icons.cache.get(def.id);
      if (cached !== undefined) img.src = cached;
      else requestAnimationFrame(() => setTimeout(() => { img.src = this.icons.item(def); }, 0));
    }
  }

  showDetail(def) {
    const known = collection.has(def.id), e = collection.entry(def.id);
    $('#det-img').src = this.icons.item(def);
    $('#det-img').style.filter = known ? '' : 'brightness(0) opacity(0.25)';
    const rt = $('#det-rarity');
    rt.textContent = ITEMS.rarity[def.rarity].label; rt.style.color = known ? (def.rarity === 'COMMON' ? '#8a8270' : def.rarity === 'UNCOMMON' ? '#4f8a5a' : def.rarity === 'RARE' ? '#3f6fb0' : '#a8781e') : '#999';
    $('#det-name').textContent = known ? def.name : '？？？';
    $('#det-desc').textContent = known ? def.desc : (def.category === 'treasure' ? `${stageName(def.stage)}のどこかに眠っているらしい。` : 'まだ見つけていない。探索を続けよう。');
    const meta = [];
    if (known) {
      meta.push(['分類', def.category === 'treasure' ? '宝物' : def.category === 'recovery' ? '回復アイテム' : '自然']);
      if (def.effect?.stamina) meta.push(['効果', `スタミナ +${def.effect.stamina}`]);
      if (def.season) meta.push(['季節', `${SEASONS[def.season].name}限定`]);
      meta.push(['発見した場所', stageName(e.firstStage)]);
      meta.push(['見つけた回数', `${e.count} 回`]);
      meta.push(['最初の発見', new Date(e.firstAt).toLocaleDateString('ja-JP')]);
    } else if (def.category !== 'treasure') meta.push(['ヒント', `${stageName(def.stage)}${def.season ? `の${SEASONS[def.season].name}` : ''}で見つかる`]);
    $('#det-meta').innerHTML = meta.map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('');
    $('#col-detail').classList.remove('hidden');
  }

  // ---------- 愛馬 ----------
  renderHorse(onRename) {
    const h = saveManager.data.horse;
    $('#horse-img').src = this.icons.horsePortrait();
    const inp = $('#horse-name');
    inp.value = h.name;
    $('#horse-name-save').onclick = () => {
      const v = inp.value.trim().slice(0, 12);
      if (v) { onRename(v); inp.blur(); this.toast(`名前を「${v}」にしました`, 'green'); }
    };
    $('#horse-bond').textContent = `${'♥'.repeat(Math.max(1, Math.round(growth.affection01 * 5)))}${'♡'.repeat(5 - Math.max(1, Math.round(growth.affection01 * 5)))}　${growth.affectionLabel()}`;
    const nextP = growth.nextGrowthProgress();
    const t = collection.treasureProgress();
    const goldTotal = STAGES.reduce((a, s) => a + s.spawns.filter((x) => x.item === 'golden_apple').length, 0);
    const stats = [
      ['最大スタミナ', `${Math.round(growth.maxStamina)}<small>/ ${GROWTH.maxStaminaCap}</small>`, (growth.maxStamina / GROWTH.maxStaminaCap) * 100, '金色のりんごと走行距離で成長'],
      ['駈歩の最高速度', `${(growth.canterSpeed * 3.6).toFixed(1)}<small>km/h</small>`, ((growth.canterSpeed - 8.6) / GROWTH.speedBonusCap) * 100, nextP === null ? '成長の上限に達した' : `次の成長まで ${Math.round(nextP * 100)}%`],
      ['親密度', `${Math.round(h.affection)}<small>/ ${GROWTH.affectionCap}</small>`, growth.affection01 * 100, '高いほどスタミナの回復が早くなる'],
      ['累計走行距離', `${(h.distance / 1000).toFixed(2)}<small>km</small>`, null, `ごはんをあげた回数 ${h.feedCount} 回`],
      ['発見した宝物', `${t.done}<small>/ ${t.total}</small>`, (t.done / t.total) * 100, ''],
      ['金色のりんご', `${h.goldenApples.length}<small>/ ${goldTotal}</small>`, (h.goldenApples.length / goldTotal) * 100, '各ステージに2つずつ'],
    ];
    $('#horse-stats').innerHTML = stats.map(([lb, vl, pct, sub]) => `<div class="stat"><div class="lb">${lb}</div><div class="vl">${vl}</div>${pct !== null ? `<div class="bar"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>` : ''}${sub ? `<div class="sub">${sub}</div>` : ''}</div>`).join('');
  }

  // ---------- 設定 ----------
  renderSettings(handlers) {
    const s = saveManager.data.settings;
    const g = $('#settings-grid');
    const slider = (key, label, min, max, step, fmt = (v) => `${Math.round(v * 100)}`) =>
      `<div class="set-row"><label>${label}<b id="v-${key}">${fmt(s[key])}</b></label><input type="range" data-k="${key}" min="${min}" max="${max}" step="${step}" value="${s[key]}"></div>`;
    const fsOK = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
    g.innerHTML = [
      slider('masterVolume', 'マスター音量', 0, 1, 0.01),
      slider('ambienceVolume', '環境音', 0, 1, 0.01),
      slider('hoofVolume', '馬の足音', 0, 1, 0.01),
      slider('sfxVolume', '効果音', 0, 1, 0.01),
      `<div class="set-row set-wide"><label>足音の種類<b>${AudioManager.HOOF_STYLES[s.hoofStyle]?.label || ''}</b></label><div class="hoof-list" id="hoof-list">${Object.entries(AudioManager.HOOF_STYLES).map(([id, h]) => `<button data-h="${id}" class="hoof-opt ${s.hoofStyle === id ? 'on' : ''}"><b>${h.label}</b><small>${h.desc}</small><span>▶ 試聴</span></button>`).join('')}</div><span class="set-note">押すと試し聴きして、その足音に切り替わる（歩き→駆け足の順に鳴る）</span></div>`,
      slider('cameraSensitivity', 'カメラ感度', 0.3, 2.0, 0.05, (v) => v.toFixed(2)),
      slider('cameraShake', 'カメラの揺れ', 0, 1, 0.01),
      `<div class="set-row"><label>グラフィック品質<b>${({ low: '低', mid: '中', high: '高' })[s.quality]}</b></label><div class="seg" id="seg-q">${['low', 'mid', 'high'].map((q) => `<button data-q="${q}" class="${s.quality === q ? 'on' : ''}">${({ low: '低', mid: '中', high: '高' })[q]}</button>`).join('')}</div><span class="set-note">描画解像度は即時、地形・植物の密度は次のステージ読み込み時に反映</span></div>`,
      `<div class="set-row"><label>視点の自動復帰<b>${s.autoRecenter ? 'ON' : 'OFF'}</b></label><div class="seg" id="seg-rc"><button data-v="1" class="${s.autoRecenter ? 'on' : ''}">ON</button><button data-v="0" class="${!s.autoRecenter ? 'on' : ''}">OFF</button></div><span class="set-note">走行中、しばらく視点を動かさないと前方へ戻る</span></div>`,
      `<div class="set-row"><label>探索のヒント<b>${s.exploreHint ? 'ON' : 'OFF'}</b></label><div class="seg" id="seg-hint"><button data-v="1" class="${s.exploreHint ? 'on' : ''}">ON</button><button data-v="0" class="${!s.exploreHint ? 'on' : ''}">OFF</button></div><span class="set-note">近くに見つけられるものがあると、画面上部に方向の矢印が出る</span></div>`,
      `<div class="set-row"><label>全画面表示</label>${fsOK ? '<button class="small-btn" id="btn-fs" style="width:fit-content">全画面の切り替え</button>' : '<span class="set-note">このブラウザは全画面表示に対応していません（iOSはホーム画面に追加すると全画面で遊べます）</span>'}</div>`,
      `<div class="set-row"><label>セーブデータ</label><button class="small-btn danger" id="btn-reset" style="width:fit-content">記録を初期化する</button><span class="set-note">図鑑・愛馬の成長がすべて消えます（設定は残ります）</span></div>`,
    ].join('');
    $$('input[type=range]', g).forEach((r) => r.addEventListener('input', () => {
      const k = r.dataset.k, v = parseFloat(r.value);
      s[k] = v;
      $(`#v-${k}`).textContent = k === 'cameraSensitivity' ? v.toFixed(2) : Math.round(v * 100);
      handlers.onChange(k, v);
    }));
    $$('#seg-q button', g).forEach((b) => b.addEventListener('click', () => { s.quality = b.dataset.q; handlers.onChange('quality', s.quality); this.renderSettings(handlers); }));
    $$('#seg-rc button', g).forEach((b) => b.addEventListener('click', () => { s.autoRecenter = b.dataset.v === '1'; handlers.onChange('autoRecenter', s.autoRecenter); this.renderSettings(handlers); }));
    $$('#hoof-list button', g).forEach((b) => b.addEventListener('click', () => {
      s.hoofStyle = b.dataset.h; handlers.onChange('hoofStyle', s.hoofStyle); handlers.onPreviewHoof(s.hoofStyle);
      $$('#hoof-list button', g).forEach((x) => x.classList.toggle('on', x === b));
      b.closest('.set-row').querySelector('label b').textContent = AudioManager.HOOF_STYLES[s.hoofStyle].label;
    }));
    $$('#seg-hint button', g).forEach((b) => b.addEventListener('click', () => { s.exploreHint = b.dataset.v === '1'; handlers.onChange('exploreHint', s.exploreHint); this.renderSettings(handlers); }));
    $('#btn-fs')?.addEventListener('click', handlers.onFullscreen);
    $('#btn-reset').addEventListener('click', handlers.onReset);
  }

  confirm(msg) {
    return new Promise((res) => {
      $('#confirm-msg').textContent = msg;
      const m = $('#confirm');
      m.classList.remove('hidden');
      const done = (v) => { m.classList.add('hidden'); res(v); };
      $('#confirm-yes').onclick = () => done(true);
      $('#confirm-no').onclick = () => done(false);
    });
  }

  // ---------- HUD ----------
  setStageLabel(st) {
    const se = st.season && st.season.id !== 'spring' ? `・${st.season.name}` : '';
    $('#hud-stage').innerHTML = `<small>STAGE ${st.index}</small>${esc(st.name)}${se}`; $('#pause-stage').textContent = `${st.index}　${st.name}${se}`;
  }

  setStamina(v, max, exhausted) {
    const fill = $('#stam-fill');
    fill.style.width = `${(v / max) * 100}%`;
    fill.classList.toggle('low', v / max < 0.25 && !exhausted);
    fill.classList.toggle('out', exhausted);
    // 最大スタミナが増えるほどゲージが長くなる
    $('.stamina-bar').style.width = `${Math.min(260, 120 + (max - 100) * 0.9)}px`;
    $('#stam-num').textContent = `${Math.round(v)} / ${Math.round(max)}`;
    $('#btn-dash').classList.toggle('disabled', exhausted);
  }
  flashStamina() { const b = $('#stam-flash'); b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash'); }

  setCounters(stageId, bump = null) {
    const t = collection.treasureProgress(), n = collection.natureProgress(stageId);
    $('#cnt-treasure').textContent = `${t.done}/${t.total}`;
    $('#cnt-nature').textContent = `${n.done}/${n.total}`;
    if (bump) { const el = $(bump === 'treasure' ? '#cnt-treasure' : '#cnt-nature').parentElement; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  }

  // 気配の矢印：rel は視線から見たアイテムの方向（左が正）、k は近さ（0..1）
  setHint(rel, k) {
    const h = $('#hint');
    if (rel === null) { if (!h.classList.contains('hidden')) h.classList.add('hidden'); return; }
    h.classList.remove('hidden');
    h.style.opacity = (0.35 + 0.65 * k).toFixed(2);
    h.querySelector('svg').style.transform = `rotate(${(-rel * 180 / Math.PI).toFixed(1)}deg)`;
  }

  setDash(on) { $('#btn-dash').classList.toggle('on', on); }

  showPick(item) {
    const b = $('#btn-pick');
    if (!item) { if (!b.classList.contains('hidden')) b.classList.add('hidden'); this._pickId = null; return; }
    if (this._pickId === item.key) return;
    this._pickId = item.key;
    const known = collection.has(item.def.id) || item.def.category === 'special';
    $('#pick-label').textContent = known ? item.def.name : (item.def.category === 'treasure' ? '何かが光っている' : '？？？');
    $('.pick-ico', b).textContent = item.def.category === 'recovery' || item.def.category === 'special' ? '🍎' : item.def.category === 'treasure' ? '✦' : '✋';
    b.classList.remove('hidden', 'rare', 'legendary');
    if (item.def.rarity === 'RARE') b.classList.add('rare');
    if (item.def.rarity === 'LEGENDARY') b.classList.add('legendary');
  }

  toast(msg, cls = '') {
    const t = document.createElement('div');
    t.className = `toast ${cls}`; t.textContent = msg;
    $('#toasts').appendChild(t);
    setTimeout(() => t.remove(), 3300);
  }

  viewpoint(name) {
    const v = $('#viewpoint-hint');
    v.textContent = `— ${name} —`;
    v.classList.remove('hidden'); v.style.animation = 'none'; void v.offsetWidth; v.style.animation = '';
    clearTimeout(this._vpT); this._vpT = setTimeout(() => v.classList.add('hidden'), 5000);
  }

  discovery(def, sub, onDone) {
    const d = $('#discovery');
    d.className = `discovery ${def.rarity === 'LEGENDARY' ? 'legendary' : def.rarity === 'RARE' ? 'rare' : ''}`;
    $('#disc-img').src = this.icons.item(def);
    const r = $('#disc-rarity'); r.textContent = ITEMS.rarity[def.rarity].label; r.style.color = rarityColor(def.rarity);
    $('#disc-name').textContent = def.name;
    $('#disc-sub').textContent = sub;
    $('.disc-head', d).textContent = def.category === 'special' ? 'LEGENDARY FRUIT' : 'NEW DISCOVERY';
    const card = d.querySelector('.disc-card');
    const close = () => { if (d.classList.contains('hidden')) return; d.classList.add('hidden'); card.onpointerdown = null; clearTimeout(this._discT); onDone && onDone(); };
    d.classList.remove('hidden');
    card.onpointerdown = (e) => { e.stopPropagation(); close(); };
    clearTimeout(this._discT);
    this._discT = setTimeout(close, def.rarity === 'LEGENDARY' ? 4200 : 2800);
  }

  complete(name, onDone) {
    const c = $('#complete');
    $('#complete-name').textContent = name;
    c.classList.remove('hidden');
    const close = () => { c.classList.add('hidden'); c.onpointerdown = null; onDone && onDone(); };
    c.onpointerdown = close;
    setTimeout(close, 4500);
  }
}
