// ============================================================
//  エントリーポイント：画面遷移・ゲームループ・各システムの統合
// ============================================================
import * as THREE from '../vendor/three.module.js?v=20261210-224710';
import { GAME, QUALITY, GROWTH, GAITS, ITEMS } from './config.js?v=20261210-224710';
import { STAGES, STAGE_MAP, TITLE_SCENE } from './data/stages.js?v=20261210-224710';
import { SEASONS, seasonalStage } from './data/seasons.js?v=20261210-224710';
import { saveManager } from './core/save.js?v=20261210-224710';
import { audio } from './core/audio.js?v=20261210-224710';
import { StageWorld } from './world/stageWorld.js?v=20261210-224710';
import { HorseRig } from './game/horse.js?v=20261210-224710';
import { Player } from './game/player.js?v=20261210-224710';
import { StaminaSystem } from './game/stamina.js?v=20261210-224710';
import { ItemManager } from './game/items.js?v=20261210-224710';
import { collection } from './game/collection.js?v=20261210-224710';
import { growth } from './game/growth.js?v=20261210-224710';
import { Input } from './ui/input.js?v=20261210-224710';
import { UI } from './ui/ui.js?v=20261210-224710';
import { IconRenderer } from './ui/icons.js?v=20261210-224710';
import { StageMap } from './ui/map.js?v=20261210-224710';

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);

class Game {
  constructor() {
    saveManager.load();
    this.settings = saveManager.data.settings;
    if (params.get('quality') && QUALITY[params.get('quality')]) this.settings.quality = params.get('quality');
    this.canvas = $('#gl');
    try {
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    } catch (e) {
      document.body.insertAdjacentHTML('beforeend', '<div style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#141a15;color:#eee;z-index:999;padding:2em;text-align:center">この端末・ブラウザでは WebGL を利用できないため、ゲームを起動できません。</div>');
      throw e;
    }
    const r = this.renderer;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    this.dynScale = 1;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.08, 1600);
    this.rig = new HorseRig();
    this.scene.add(this.rig.root);
    this.rig.camHolder.add(this.camera);
    this.player = new Player();
    this.stamina = new StaminaSystem(growth.maxStamina);
    this.input = new Input($('#hud'));
    this.icons = new IconRenderer(r);
    this.ui = new UI(this.icons);
    this.world = null; this.items = null; this.stage = null;
    this.state = 'boot'; this.returnTo = 'title';
    this.time = 0; this.last = performance.now();
    this.popupQueue = []; this.popupOpen = false;
    this.seenViewpoints = new Set();
    this.hudTimer = 0;
    this.fps = { acc: 0, n: 0, t: 0, low: 0, high: 0 };
    this.attract = { i: 0, t: 0 };
    audio.setVolumes(this.settings);
    this._bind();
    this._resize();
    if (saveManager.notice) setTimeout(() => this.ui.toast(saveManager.notice), 1500);
    if (params.has('debug')) $('#fps').classList.remove('hidden');
    requestAnimationFrame((t) => this._loop(t));
    this._boot();
  }

  get quality() { return QUALITY[this.settings.quality] || QUALITY.mid; }

  // ---------------- 起動・画面遷移 ----------------
  async _boot() {
    this.ui.show('screen-loading');
    this.ui.loading(null, 0, '世界を準備しています');
    const direct = params.get('stage') && STAGE_MAP[params.get('stage')];
    if (direct) { await this.startStage(STAGE_MAP[params.get('stage')], params.get('season') || 'spring'); return; }
    await this._loadWorld(STAGE_MAP[TITLE_SCENE.stage], TITLE_SCENE.sky, (p, m) => this.ui.loading(null, p, m));
    this._enterAttract();
    this.goTitle();
  }

  async _loadWorld(stage, skyOverride, progress) {
    this.items?.dispose(); this.items = null;
    if (this.world) { this.world.dispose(); this.world = null; }
    this.renderer.renderLists.dispose();
    const w = new StageWorld(this.renderer, this.scene, stage, this.quality, { sky: skyOverride });
    await w.build(progress);
    this.world = w;
    this.worldStage = stage;
    this.rig.setBreathVisible(!!(stage.season && stage.season.breath));
    // シェーダーを先にコンパイルしておく（最初のカクつきを防ぐ）
    try { this.renderer.compile(this.scene, this.camera); } catch (e) {}
  }

  _enterAttract() {
    const main = this.world.recipe.pathList.find((p) => p.main) || this.world.recipe.pathList[0];
    this.attract = { path: main.pts, i: 4, t: 0 };
    const [x, z] = main.pts[2], [x2, z2] = main.pts[6];
    this.player.place(x, z, Math.atan2(-(x2 - x), -(z2 - z)), this.world.terrain);
  }

  goTitle() {
    this.state = 'title'; this.returnTo = 'title';
    $('#hud').classList.add('hidden');
    this.ui.show('screen-title');
    this._startAmbience();
  }

  openScreen(name, from) {
    this.returnTo = from;
    if (name === 'stages') {
      const render = () => this.ui.renderStages((st) => { audio.tap(); this._autoFullscreen(); this.startStage(st, saveManager.data.lastSeason); }, saveManager.data.lastSeason,
        (se) => { audio.tap(); saveManager.data.lastSeason = se; saveManager.saveSoon(300); render(); });
      render();
      this.ui.show('screen-stages');
    }
    if (name === 'collection') { this.ui.renderCollection(this.stage?.id); this.ui.show('screen-collection'); }
    if (name === 'horse') { this.ui.renderHorse((n) => { saveManager.data.horse.name = n; saveManager.save(); }); this.ui.show('screen-horse'); }
    if (name === 'settings') { this.ui.renderSettings(this._settingsHandlers()); this.ui.show('screen-settings'); }
    if (name === 'howto') { this.ui.show('screen-howto'); document.querySelector('#screen-howto .howto').scrollTop = 0; }
    this.state = name;
  }

  goBack() {
    audio.tap();
    if (this.returnTo === 'pause') { this.state = 'pause'; this.ui.show('pause'); }
    else if (this.returnTo === 'stages') this.openScreen('stages', 'title');
    else this.goTitle();
  }

  async startStage(baseStage, season = 'spring') {
    // ステージ定義に季節（空・色・植生・アイテム）を重ねる
    const stage = seasonalStage(baseStage, SEASONS[season] ? season : 'spring');
    this.state = 'loading';
    this.input.setEnabled(false);
    $('#hud').classList.add('hidden');
    this.ui.show('screen-loading');
    this.ui.loading(stage, 0, '準備しています');
    audio.stopAmbience();
    saveManager.flush();
    await this._loadWorld(stage, null, (p, m) => this.ui.loading(stage, p, m));
    this.stage = stage;
    this.items = new ItemManager(this.scene, this.world, stage);
    this.map = new StageMap(this.world, stage);
    this.mmTimer = 0;
    this.world.grass.setExclusions(this.items.items);
    const s = this.world.recipe.start;
    this.player.place(s.x, s.z, this._pathYaw(s.x, s.z, s.yaw), this.world.terrain);
    this.stamina.setMax(growth.maxStamina, true);
    this.stamina.exhausted = false;
    this.seenViewpoints.clear();
    this.ui.loading(stage, 1, '');
    // 1フレーム描画してステージ選択用のサムネイルを保存
    this._updateRig(0.016, { moveX: 0 });
    this.world.update(0.016, this.time, this.camera, this.player.pos);
    // 馬を隠し、少し見上げた景色を撮影
    this.rig.horseOffset.visible = false;
    const pitch0 = this.camera.rotation.x;
    this.camera.rotation.x = 0.02;
    this.renderer.render(this.scene, this.camera);
    this._captureThumb(`${stage.id}_${stage.season.id}`);
    this.rig.horseOffset.visible = true;
    this.camera.rotation.x = pitch0;
    saveManager.data.stats.plays++;
    saveManager.save();
    this.ui.setStageLabel(stage);
    this.ui.setCounters(stage.id);
    this.ui.setStamina(this.stamina.value, this.stamina.max, false);
    this.ui.hideAll();
    $('#hud').classList.remove('hidden');
    this.input.setEnabled(true);
    this.state = 'play';
    this._startAmbience();
    this.ui.toast(`${stage.name}に到着　—　自由に散策しよう`);
  }

  // スタート地点の向きを、近くの主要な道の進行方向に合わせる
  _pathYaw(x, z, fallback) {
    const main = this.world.recipe.pathList.filter((p) => p.main);
    let best = null, bd = 25;
    for (const p of main) p.pts.forEach((pt, i) => { const d = Math.hypot(pt[0] - x, pt[1] - z); if (d < bd) { bd = d; best = { p, i }; } });
    if (!best) return fallback;
    const pts = best.p.pts, fwd = (k) => pts[Math.min(pts.length - 1, Math.max(0, k))];
    const cands = [fwd(best.i + 5), fwd(best.i - 5)].map(([px, pz]) => Math.atan2(-(px - x), -(pz - z)));
    // 既定の向きに近い方を選ぶ
    const diff = (a) => Math.abs(Math.atan2(Math.sin(a - fallback), Math.cos(a - fallback)));
    return diff(cands[0]) <= diff(cands[1]) ? cands[0] : cands[1];
  }

  _captureThumb(id) {
    try {
      const src = this.canvas, w = 480, h = Math.round(480 * src.height / src.width);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d').drawImage(src, 0, 0, w, h);
      const url = c.toDataURL('image/jpeg', 0.72);
      if (url.length > 2000) this.ui.saveThumb(id, url);
    } catch (e) {}
  }

  exitStage(to) {
    this.input.setEnabled(false);
    this.ui.setHint(null);
    this.earHint = 0;
    this.items?.dispose(); this.items = null;
    this.map = null;
    this.stage = null;
    saveManager.flush();
    $('#hud').classList.add('hidden');
    this._enterAttract();
    if (to === 'title') this.goTitle();
    else { this.openScreen('stages', 'title'); }
  }

  // ---------------- 地図 ----------------
  openMap(from) {
    if (!this.map) return;
    audio.tap();
    this.mapFrom = from;
    this.state = 'map';
    this.input.setEnabled(false);
    this.ui.setHint(null);
    document.querySelector('#map-title').textContent = `${this.stage.name}${this.stage.season && this.stage.season.id !== 'spring' ? '・' + this.stage.season.name : ''}の地図`;
    this.ui.show('mapview');
    requestAnimationFrame(() => this._drawFullMap());
  }

  _drawFullMap() {
    const c = document.querySelector('#map-c'), dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = c.clientWidth, H = c.clientHeight;
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.map.drawFull(g, W, H, this.player.pos, this.player.yaw);
  }

  closeMap() {
    audio.tap();
    if (this.mapFrom === 'pause') { this.state = 'pause'; this.ui.show('pause'); }
    else this.resume();
  }

  _drawMinimap(dt) {
    this.mmTimer -= dt;
    if (this.mmTimer > 0 || !this.map) return;
    this.mmTimer = 0.08;
    const c = this._mm || (this._mm = document.querySelector('#minimap-c'));
    const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(c.clientWidth * dpr);
    if (c.width !== W) { c.width = c.height = W; }
    this.map.drawMini(c.getContext('2d'), W, this.player.pos, this.player.yaw + this.player.lookYaw);
  }

  openPause() {
    this.ui.setHint(null);
    this.state = 'pause';
    this.input.setEnabled(false);
    this.ui.setDash(false);
    this.ui.show('pause');
    saveManager.flush();
  }

  resume() {
    this.ui.hideAll();
    this.state = 'play';
    this.input.setEnabled(true);
  }

  _startAmbience() {
    if (!audio.ready || !this.world) return;
    const type = this.worldStage.ambience;
    const season = this.worldStage.season?.id || 'spring';
    if (audio.amb && audio.amb.type === type && audio.amb.season === season) return;
    audio.startAmbience(type, { river: this.world.recipe.river, shore: this.world.recipe.shore }, season);
  }

  _settingsHandlers() {
    return {
      onChange: (k, v) => {
        if (/Volume$/.test(k) || k === 'hoofStyle') audio.setVolumes(this.settings);
        if (k === 'quality') this._resize();
        saveManager.saveSoon(300);
      },
      onFullscreen: () => this._toggleFullscreen(),
      onPreviewHoof: (id) => { audio.unlock(); setTimeout(() => audio.previewHoof(id), 60); },
      onReset: async () => {
        const ok = await this.ui.confirm('図鑑の記録と愛馬の成長をすべて初期化します。元に戻すことはできません。よろしいですか？');
        if (!ok) return;
        saveManager.reset();
        try { localStorage.removeItem(GAME.saveKey + '.thumbs'); } catch (e) {}
        this.ui.thumbs = {};
        this.stamina.setMax(growth.maxStamina, true);
        this.ui.toast('記録を初期化しました');
        if (this.stage) this.ui.setCounters(this.stage.id);
      },
    };
  }

  // スマートフォンでは、ステージ開始のタップで自動的に全画面にする（タップ操作の中でしか許可されないため）
  _autoFullscreen() {
    const d = document, el = d.documentElement;
    if (!matchMedia('(pointer: coarse)').matches || d.fullscreenElement || d.webkitFullscreenElement) return;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!req) return;
    try {
      const p = req.call(el, { navigationUI: 'hide' });
      if (p && p.then) p.then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
    } catch (e) {}
  }

  async _toggleFullscreen() {
    const d = document, el = d.documentElement;
    try {
      if (!(d.fullscreenElement || d.webkitFullscreenElement)) {
        await (el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : el.webkitRequestFullscreen());
        try { await screen.orientation?.lock?.('landscape'); } catch (e) {}
      } else await (d.exitFullscreen ? d.exitFullscreen() : d.webkitExitFullscreen());
    } catch (e) { this.ui.toast('全画面表示に切り替えられませんでした'); }
  }

  // ---------------- イベント ----------------
  _bind() {
    document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => { audio.tap(); this.openScreen(b.dataset.go, 'title'); }));
    document.querySelector('#minimap').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (this.state === 'play') this.openMap('play'); });
    document.querySelector('#map-close').addEventListener('click', () => this.closeMap());
    window.addEventListener('keydown', (e) => { if (e.code === 'KeyN') { if (this.state === 'play') this.openMap('play'); else if (this.state === 'map') this.closeMap(); } });
    window.addEventListener('resize', () => { if (this.state === 'map') this._drawFullMap(); });
    const fsT = document.querySelector('#btn-fs-title');
    if (!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)) fsT.classList.add('hidden');
    fsT.addEventListener('click', () => this._toggleFullscreen());
    document.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', () => this.goBack()));
    document.querySelectorAll('[data-pause]').forEach((b) => b.addEventListener('click', () => {
      audio.tap();
      const a = b.dataset.pause;
      if (a === 'resume') this.resume();
      else if (a === 'map') this.openMap('pause');
      else if (a === 'stages' || a === 'title') this.exitStage(a);
      else this.openScreen(a, 'pause');
    }));
    // 最初の操作で音声を有効化
    const unlock = () => { audio.unlock(); setTimeout(() => this._startAmbience(), 50); };
    // Chrome/Safari ではタッチの「指を離した時」がユーザー操作として扱われるため複数のイベントで解除を試みる
    for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, unlock, { capture: true });
    window.addEventListener('resize', () => this._resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this._resize(), 300));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { audio.suspend(); saveManager.flush(); if (this.state === 'play') this.openPause(); }
      else { audio.resume(); this.last = performance.now(); }
    });
    window.addEventListener('pagehide', () => saveManager.flush());
    // 誤操作によるスクロール・ズームを防ぐ
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  _resize() {
    const w = window.innerWidth, h = window.innerHeight;
    const pr = Math.min(window.devicePixelRatio || 1, this.quality.pixelRatio) * this.dynScale;
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // ---------------- ループ ----------------
  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));
    if (document.hidden) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;
    this.time += dt;
    if (this.world && this.state !== 'loading') {
      if (this.state === 'play') this._updatePlay(dt);
      else if (this.state === 'pause' || this.state === 'map') this._updateRig(dt, { moveX: 0 });
      else this._updateAttract(dt);
      this.world.update(dt, this.time, this.camera, this.player.pos);
      this.items?.update(dt, this.player.pos);
      this.renderer.render(this.scene, this.camera);
    }
    this._monitor(dt);
  }

  _updateRig(dt, inp) {
    const p = this.player;
    this.rig.update({ dt, speed: Math.abs(p.speed), phase: p.phase, w: p.w, turn: p.turnInput, lookYaw: p.lookYaw, shake: this.settings.cameraShake, affection01: growth.affection01, hint: this.earHint || 0 });
    p.applyToRig(this.rig, this.camera, dt, this.settings.cameraShake);
  }

  _updateAttract(dt) {
    const A = this.attract, p = this.player;
    if (!A.path) return;
    A.t += dt;
    let [tx, tz] = A.path[A.i % A.path.length];
    if (Math.hypot(tx - p.pos.x, tz - p.pos.z) < 5) { A.i = (A.i + 1) % A.path.length; [tx, tz] = A.path[A.i]; }
    const want = Math.atan2(-(tx - p.pos.x), -(tz - p.pos.z));
    let err = want - p.yaw; err = Math.atan2(Math.sin(err), Math.cos(err));
    const inp = { moveX: THREE.MathUtils.clamp(-err * 1.6, -1, 1), moveY: 0.5, keyboard: true, dash: false, lookDX: 0, lookDY: 0, lookActive: true, lastLookTime: performance.now() };
    p.update(dt, inp, this.world, this.stamina, growth.canterSpeed, { ...this.settings, autoRecenter: false }, audio.ready ? audio : null);
    p.lookYaw = Math.sin(A.t * 0.08) * 0.45; p.lookPitch = -0.04 + Math.sin(A.t * 0.05) * 0.03;
    this.stamina.update(dt, p.gait, 1, growth.affection01);
    this._updateRig(dt, inp);
    audio.updateAmbience(dt, p.pos, Math.abs(p.speed));
  }

  _updatePlay(dt) {
    const inp = this.input.read();
    if (inp.menu) { this.openPause(); return; }
    const p = this.player, st = this.stamina;
    p.update(dt, inp, this.world, st, growth.canterSpeed, this.settings, audio);
    const gs = p.gait === 'canter' ? growth.canterSpeed : GAITS[p.gait]?.speed || 1;
    st.update(dt, p.gait, Math.min(1.2, Math.abs(p.speed) / Math.max(0.5, gs)), growth.affection01);
    if (this.input.dash && !st.canRun()) {
      this.input.dash = false;
      if (!this._exhaustToastAt || this.time - this._exhaustToastAt > 8) { this.ui.toast('スタミナが切れた　—　立ち止まると回復する'); this._exhaustToastAt = this.time; }
    }
    this._updateRig(dt, inp);
    audio.updateAmbience(dt, p.pos, Math.abs(p.speed));

    // 走行距離による成長
    if (p.distAcc > 4) {
      const ev = growth.addDistance(p.distAcc);
      p.distAcc = 0;
      if (ev.length) {
        st.setMax(growth.maxStamina);
        const e = ev.reduce((a, b) => ({ stamina: a.stamina + b.stamina, speed: a.speed + b.speed }), { stamina: 0, speed: 0 });
        const parts = [];
        if (e.stamina > 0) parts.push(`最大スタミナ +${e.stamina}`);
        if (e.speed > 0) parts.push(`速さ +${(e.speed * 3.6).toFixed(1)}km/h`);
        this.ui.toast(`${saveManager.data.horse.name}が少し成長した　${parts.join('　')}`, 'gold');
        audio.growth();
        saveManager.save();
      } else saveManager.saveSoon(4000);
    }

    // アイテム
    const near = this.items.nearest(p.pos, p.forward);
    this.ui.showPick(near);
    if (inp.pick && near) this._pickup(near);

    // 気配（近くのアイテムの方向）
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const nh = this.items.nearestWithin(p.pos, ITEMS.hintDistance);
    if (nh) {
      const bearing = Math.atan2(-(nh.it.x - p.pos.x), -(nh.it.z - p.pos.z));
      const target = Math.max(-1, Math.min(1, wrap(bearing - p.yaw)));
      this.earHint = (this.earHint || 0) + (target - (this.earHint || 0)) * Math.min(1, dt * 2);
      if (this.settings.exploreHint && !near) this.ui.setHint(wrap(bearing - p.yaw - p.lookYaw), 1 - nh.d / ITEMS.hintDistance);
      else this.ui.setHint(null);
    } else { this.earHint = (this.earHint || 0) * (1 - Math.min(1, dt * 2)); this.ui.setHint(null); }

    // 展望スポット
    for (const vp of this.world.recipe.viewpoints || []) {
      if (!this.seenViewpoints.has(vp.name) && Math.hypot(vp.x - p.pos.x, vp.z - p.pos.z) < 12) { this.seenViewpoints.add(vp.name); this.ui.viewpoint(vp.name); }
    }

    this._drawMinimap(dt);
    this.hudTimer -= dt;
    if (this.hudTimer <= 0) { this.hudTimer = 0.1; this.ui.setStamina(st.value, st.max, st.exhausted); this.ui.setDash(this.input.dash && st.canRun()); }
  }

  _pickup(it) {
    const def = it.def, h = saveManager.data.horse;
    this.items.take(it);
    this.ui.showPick(null);
    let sub = '';
    if (def.category === 'recovery') {
      const got = this.stamina.recover(def.effect.stamina);
      this.ui.flashStamina();
      audio.munch();
      growth.addAffection(GROWTH.affectionPerFeed);
      h.feedCount++;
      this.ui.toast(`${def.name}を${h.name}にあげた　スタミナ +${Math.round(got)}`, 'green');
      sub = `スタミナ +${def.effect.stamina} ・ 自然図鑑に記録`;
    } else if (def.category === 'special') {
      const inc = growth.eatGoldenApple(it.key);
      this.stamina.setMax(growth.maxStamina, true);
      this.ui.flashStamina();
      audio.legendary();
      growth.addAffection(3);
      this._queuePopup(() => new Promise((res) => this.ui.discovery(def, inc > 0 ? `最大スタミナ +${inc}　（${growth.maxStamina}）` : '最大スタミナは上限に達している', res)));
    } else {
      audio.pickup(def.rarity);
      sub = def.category === 'treasure' ? '宝物図鑑に記録しました' : `自然図鑑「${this.stage.name}」に記録しました`;
    }
    if (def.category !== 'special') {
      const reg = collection.register(def.id, this.stage.id);
      if (reg.isNew) {
        growth.addAffection(GROWTH.affectionPerDiscovery);
        if (def.rarity !== 'LEGENDARY') audio.discovery();
        this._queuePopup(() => new Promise((res) => this.ui.discovery(def, sub, res)));
        for (const c of reg.completed) this._queuePopup(() => new Promise((res) => { audio.complete(); this.ui.complete(c.name, res); }));
      } else if (def.category !== 'recovery') this.ui.toast(`${def.name}を拾った`);
      this.ui.setCounters(this.stage.id, reg.isNew ? (def.category === 'treasure' ? 'treasure' : 'nature') : null);
    }
    saveManager.save();
  }

  _queuePopup(fn) {
    this.popupQueue.push(fn);
    if (!this.popupOpen) this._nextPopup();
  }
  async _nextPopup() {
    const fn = this.popupQueue.shift();
    if (!fn) { this.popupOpen = false; return; }
    this.popupOpen = true;
    await fn();
    this._nextPopup();
  }

  // 端末性能に合わせて描画解像度を自動調整
  _monitor(dt) {
    const f = this.fps;
    f.acc += dt; f.n++; f.t += dt;
    if (f.t >= 1) {
      const fps = f.n / f.acc;
      if (params.has('debug')) $('#fps').textContent = `${fps.toFixed(0)} fps · ${this.renderer.info.render.calls} calls · ${(this.renderer.info.render.triangles / 1000).toFixed(0)}k tri · x${this.renderer.getPixelRatio().toFixed(2)}`;
      if (this.state === 'play') {
        if (fps < 27) { f.low++; f.high = 0; } else if (fps > 55) { f.high++; f.low = 0; } else { f.low = 0; f.high = 0; }
        if (f.low >= 3 && this.dynScale > 0.6) { this.dynScale = Math.max(0.6, this.dynScale - 0.12); this._resize(); f.low = 0; }
        if (f.high >= 6 && this.dynScale < 1) { this.dynScale = Math.min(1, this.dynScale + 0.08); this._resize(); f.high = 0; }
      }
      f.acc = 0; f.n = 0; f.t = 0;
    }
  }
}

window.__game = new Game();
