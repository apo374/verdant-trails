// ============================================================
//  音響管理：すべての音を Web Audio API でその場で合成する（外部音源なし）
//  馬の足音・息遣い、環境音（鳥・川・滝・波・風）、効果音
// ============================================================

const rand = (a, b) => a + Math.random() * (b - a);

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.vol = { master: 0.9, ambience: 0.8, hoof: 0.8, sfx: 0.8 };
    this.amb = null;
    this.timers = [];
  }

  // ユーザー操作の中で呼ぶ（ブラウザの自動再生制限への対応）
  unlock() {
    if (this.ready && this.ctx.state === 'running') return;
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this._init();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      const b = this.ctx.createBuffer(1, 1, 22050), s = this.ctx.createBufferSource();
      s.buffer = b; s.connect(this.ctx.destination); s.start(0);
    } catch (e) { /* 音が出なくてもゲームは続行 */ }
  }

  _init() {
    const c = this.ctx;
    this.master = c.createGain();
    this.comp = c.createDynamicsCompressor();
    this.comp.threshold.value = -10; this.comp.ratio.value = 3;
    this.master.connect(this.comp); this.comp.connect(c.destination);
    this.busAmb = c.createGain(); this.busHoof = c.createGain(); this.busSfx = c.createGain();
    this.busAmb.connect(this.master); this.busHoof.connect(this.master); this.busSfx.connect(this.master);
    // 簡易リバーブ（自然な残響）
    this.reverb = c.createConvolver();
    this.reverb.buffer = this._impulse(2.2, 2.8);
    this.revGain = c.createGain(); this.revGain.gain.value = 0.22;
    this.reverb.connect(this.revGain); this.revGain.connect(this.master);
    this.white = this._noise('white', 4); this.pink = this._noise('pink', 6); this.brown = this._noise('brown', 6);
    this.ready = true;
    this.applyVolumes();
  }

  setVolumes(s) {
    if (s.hoofStyle) this.setHoofStyle(s.hoofStyle);
    this.vol = { master: s.masterVolume, ambience: s.ambienceVolume, hoof: s.hoofVolume, sfx: s.sfxVolume };
    this.applyVolumes();
  }

  applyVolumes() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.vol.master, t, 0.05);
    this.busAmb.gain.setTargetAtTime(this.vol.ambience * 1.6, t, 0.05);
    this.busHoof.gain.setTargetAtTime(this.vol.hoof * 1.1, t, 0.05);
    this.busSfx.gain.setTargetAtTime(this.vol.sfx, t, 0.05);
  }

  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }

  _noise(type, sec) {
    const c = this.ctx, n = Math.floor(c.sampleRate * sec);
    const buf = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
      for (let i = 0; i < n; i++) {
        const w = Math.random() * 2 - 1;
        if (type === 'white') d[i] = w * 0.5;
        else if (type === 'pink') {
          b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
          b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
          d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
        } else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      }
      // ループのつなぎ目を滑らかに（両端をクロスフェード）
      const f = Math.floor(c.sampleRate * 0.05);
      for (let i = 0; i < f; i++) { const k = i / f; d[i] = d[i] * k + d[n - f + i] * (1 - k); }
    }
    return buf;
  }

  _impulse(sec, decay) {
    const c = this.ctx, n = Math.floor(c.sampleRate * sec), buf = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay);
    }
    return buf;
  }

  _src(buf, loop = true) {
    const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = loop;
    s.loopStart = 0; s.loopEnd = buf.duration - 0.05;
    return s;
  }

  _filter(type, freq, Q = 0.7) { const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = Q; return f; }
  _gain(v = 0) { const g = this.ctx.createGain(); g.gain.value = v; return g; }
  _pan(v = 0) { const p = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : this.ctx.createGain(); if (p.pan) p.pan.value = v; return p; }

  // ノイズ → フィルタ → ゲイン の常時鳴るレイヤー
  _layer(buf, filters, gain, out, offset = 0) {
    const s = this._src(buf);
    let node = s;
    for (const f of filters) { node.connect(f); node = f; }
    const g = this._gain(gain);
    node.connect(g); g.connect(out);
    s.start(this.ctx.currentTime, offset || Math.random() * (buf.duration - 0.2));
    return { src: s, gain: g, filters };
  }

  // ---------------- 環境音 ----------------
  startAmbience(type, world, season = 'spring') {
    if (!this.ready) return;
    this.stopAmbience();
    const c = this.ctx, t = c.currentTime;
    const out = this._gain(0); out.connect(this.busAmb);
    out.gain.setTargetAtTime(1, t, 1.2);
    const send = this._gain(0.5); out.connect(send); send.connect(this.reverb);
    const A = { type, season, out, layers: {}, world, nextBird: 1, nextGull: 4, nextWave: 0.5, waveIdx: 0, gust: 0.5, gustT: 0, t: 0, babble: [], nextMinmin: 3, nextWhistle: 5, nextChirp: 0.5, nextCuckoo: 8, nextCrow: 6 };
    const L = A.layers;
    // 共通：風
    L.wind = this._layer(this.brown, [this._filter('lowpass', 420, 0.5)], 0.0, out);
    // 夏：セミ（アブラゼミの「ジー」を常に、ミンミンゼミを時々）
    if (season === 'summer' && type !== 'coast') {
      const bp = this._filter('bandpass', 4800, 3), am = this._gain(0.5);
      L.cicada = this._layer(this.white, [bp, am], 0.0, out);
      const lfo = c.createOscillator(), lg = this._gain(0.5);
      lfo.frequency.value = 70; lfo.connect(lg); lg.connect(am.gain); lfo.start();
      L.cicada.lfo = lfo;
      L.cicada.gain.gain.setTargetAtTime(type === 'forest' ? 0.7 : 0.5, t, 2);
    }
    if (type === 'forest' && season !== 'winter') {
      L.leaves = this._layer(this.pink, [this._filter('highpass', 1600), this._filter('lowpass', 6000)], 0.0, out);
    }
    if (type === 'stream') {
      L.river = this._layer(this.pink, [this._filter('bandpass', 700, 0.5)], 0, out);
      L.river2 = this._layer(this.white, [this._filter('highpass', 2500), this._filter('lowpass', 7000)], 0, out);
      for (let i = 0; i < 3; i++) {
        const f = this._filter('bandpass', 900 + i * 700, 6);
        const l = this._layer(this.white, [f], 0, out);
        A.babble.push({ l, f, base: 900 + i * 700, phase: Math.random() * 10 });
      }
      L.fall = this._layer(this.brown, [this._filter('lowpass', 2200, 0.4)], 0, out);
      L.fall2 = this._layer(this.pink, [this._filter('bandpass', 1400, 0.4)], 0, out);
    }
    if (type === 'coast') {
      L.sea = this._layer(this.brown, [this._filter('lowpass', 500, 0.5)], 0, out);
      L.surf = this._layer(this.pink, [this._filter('bandpass', 1800, 0.6)], 0, out);
      L.hiss = this._layer(this.white, [this._filter('highpass', 3500)], 0, out);
    }
    // 草むらの虫（草原・森、冬は鳴かない）
    if ((type === 'grassland' || type === 'forest') && season !== 'winter') {
      const bp = this._filter('bandpass', type === 'grassland' ? 6800 : 5600, 5), am = this._gain(0.5);
      L.insects = this._layer(this.white, [bp, am], 0, out);
      const lfo = c.createOscillator(), lg = this._gain(0.5);
      lfo.frequency.value = type === 'grassland' ? 38 : 52; lfo.connect(lg); lg.connect(am.gain); lfo.start();
      L.insects.lfo = lfo;
    }
    if (type === 'grassland' && season !== 'winter') {
      L.grass = this._layer(this.pink, [this._filter('highpass', 2400), this._filter('lowpass', 8000)], 0, out);
    }
    this.amb = A;
  }

  stopAmbience() {
    if (!this.amb || !this.ready) return;
    const A = this.amb, t = this.ctx.currentTime;
    A.out.gain.cancelScheduledValues(t);
    A.out.gain.setTargetAtTime(0, t, 0.3);
    const layers = [...Object.values(A.layers), ...A.babble.map((b) => b.l)];
    setTimeout(() => { layers.forEach((l) => { try { l.src.stop(); l.src.disconnect(); l.lfo?.stop(); } catch (e) {} }); try { A.out.disconnect(); } catch (e) {} }, 1600);
    this.amb = null;
  }

  // 毎フレーム：距離に応じた音量やランダムな鳥の声
  updateAmbience(dt, p, speed) {
    const A = this.amb;
    if (!A || !this.ready || this.ctx.state !== 'running') return;
    const c = this.ctx, t = c.currentTime, L = A.layers, W = A.world;
    A.t += dt;
    // 風の強弱（ゆっくりランダムウォーク）
    A.gustT -= dt;
    if (A.gustT <= 0) { A.gustT = rand(3, 8); A.gustTarget = rand(0.2, 1); }
    A.gust += ((A.gustTarget ?? 0.5) - A.gust) * Math.min(1, dt * 0.4);
    let windBase = A.type === 'grassland' ? 0.24 : A.type === 'coast' ? 0.15 : 0.1;
    if (A.season === 'winter') windBase *= 1.3;
    const windSpeed = Math.min(1, speed / 9) * 0.06; // 走ると風切り音
    L.wind.gain.gain.setTargetAtTime(windBase * (0.4 + A.gust) + windSpeed, t, 0.3);
    L.wind.filters[0].frequency.setTargetAtTime(300 + A.gust * 500 + speed * 40, t, 0.4);
    if (L.leaves) L.leaves.gain.gain.setTargetAtTime(0.025 + A.gust * 0.06, t, 0.4);
    if (L.insects) L.insects.gain.gain.setTargetAtTime((A.season === 'summer' ? 0.5 : 0.3) * (0.6 + 0.4 * Math.sin(A.t * 0.13)), t, 0.8);
    if (L.grass) L.grass.gain.gain.setTargetAtTime(0.015 + A.gust * 0.05, t, 0.3);

    if (A.type === 'stream' && W.river) {
      const r = W.river;
      const d = Math.max(0, Math.abs(p.x - r.rx(p.z)) - r.hw(p.z));
      const near = 1 / (1 + d / 7);
      L.river.gain.gain.setTargetAtTime(0.16 + near * 0.34, t, 0.3);
      L.river2.gain.gain.setTargetAtTime(near * 0.05, t, 0.3);
      for (const b of A.babble) {
        b.phase += dt * rand(2, 6);
        b.f.frequency.setTargetAtTime(b.base * (1 + 0.35 * Math.sin(b.phase) + 0.2 * Math.sin(b.phase * 2.7)), t, 0.05);
        b.l.gain.gain.setTargetAtTime(near * 0.06 * (0.5 + 0.5 * Math.sin(b.phase * 1.9)), t, 0.04);
      }
      const fd = Math.hypot(p.x - r.rx(r.fallZ), p.z - r.fallZ);
      const fall = 1 / (1 + Math.pow(fd / 16, 1.6));
      L.fall.gain.gain.setTargetAtTime(fall * 0.55, t, 0.3);
      L.fall2.gain.gain.setTargetAtTime(fall * 0.18, t, 0.3);
    }
    if (A.type === 'coast' && W.shore) {
      const d = Math.max(0, W.shore(p.z) - p.x);
      const near = 1 / (1 + Math.pow(d / 45, 1.3));
      A.nearSea = near;
      L.sea.gain.gain.setTargetAtTime(0.18 + near * 0.2, t, 0.5);
      A.nextWave -= dt;
      if (A.nextWave <= 0) { A.nextWave = rand(6.5, 9.5); this._wave(A, near); }
    }
    // 夏：ミンミンゼミ
    if (A.layers.cicada) {
      A.nextMinmin -= dt;
      if (A.nextMinmin <= 0) { A.nextMinmin = rand(7, 16); this._minmin(A.out); }
    }
    // 冬：木々を抜ける風のうなり
    if (A.season === 'winter') {
      A.nextWhistle -= dt;
      if (A.nextWhistle <= 0) { A.nextWhistle = rand(6, 14); this._whistle(A.out); }
    }
    // 遠くの小鳥のさえずり（途切れない背景）
    if (A.type !== 'coast' && A.season !== 'winter') {
      A.nextChirp -= dt;
      if (A.nextChirp <= 0) { A.nextChirp = rand(0.25, 1.1) * (A.type === 'forest' ? 1 : 1.8); this._chirp(A.out); }
    }
    // カッコウ（春・夏の森と草原）
    if ((A.type === 'forest' || A.type === 'grassland') && A.season !== 'winter') {
      A.nextCuckoo -= dt;
      if (A.nextCuckoo <= 0) { A.nextCuckoo = rand(14, 30); this._cuckoo(A.out); }
    }
    // 冬：遠くのカラス
    if (A.season === 'winter') {
      A.nextCrow -= dt;
      if (A.nextCrow <= 0) { A.nextCrow = rand(10, 22); this._crow(A.out); }
    }
    // 鳥
    A.nextBird -= dt;
    if (A.nextBird <= 0) {
      let busy = A.type === 'forest' ? 1 : A.type === 'stream' ? 0.6 : A.type === 'grassland' ? 0.45 : 0.25;
      if (A.season === 'winter') busy *= 0.3;
      A.nextBird = rand(0.8, 4) / busy;
      if (A.type === 'grassland') Math.random() < 0.55 ? this._skylark(A.out) : this._bird(A.out);
      else if (A.type === 'coast') this._bird(A.out, true);
      else this._bird(A.out);
    }
    if (A.type === 'coast') {
      A.nextGull -= dt;
      if (A.nextGull <= 0) { A.nextGull = rand(6, 16); this._gull(A.out); }
    }
  }

  _wave(A, near) {
    const c = this.ctx, t = c.currentTime, L = A.layers;
    const amp = 0.6 + Math.random() * 0.4;
    const swell = 2.4, crash = t + swell;
    const g = L.surf.gain.gain, h = L.hiss.gain.gain;
    g.cancelScheduledValues(t); h.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0.05 * near * amp, t + swell * 0.8);
    g.linearRampToValueAtTime((0.2 + 0.32 * near) * amp, crash + 0.25);
    g.exponentialRampToValueAtTime(0.02, crash + 4.5);
    h.setValueAtTime(h.value, t);
    h.linearRampToValueAtTime(0.0001, t + swell);
    h.linearRampToValueAtTime(0.09 * near * amp, crash + 0.6);
    h.linearRampToValueAtTime(0.03 * near * amp, crash + 2.5);
    h.exponentialRampToValueAtTime(0.0005, crash + 5.0);
    L.surf.filters[0].frequency.setValueAtTime(900, t);
    L.surf.filters[0].frequency.linearRampToValueAtTime(2200, crash + 0.2);
    L.surf.filters[0].frequency.linearRampToValueAtTime(1100, crash + 4);
  }

  _tone(out, { type = 'sine', f0, f1, start, dur, gain, pan = 0, attack = 0.01 }) {
    const c = this.ctx, o = c.createOscillator(), g = this._gain(0), p = this._pan(pan);
    o.type = type; o.frequency.setValueAtTime(f0, start);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, start + dur);
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(gain, start + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g); g.connect(p); p.connect(out);
    o.start(start); o.stop(start + dur + 0.05);
    return o;
  }

  _bird(out, sparse = false) {
    const t = this.ctx.currentTime + 0.05, pan = rand(-0.9, 0.9), dist = rand(0.25, 1);
    const g = 0.06 * dist * (sparse ? 0.6 : 1);
    const kind = Math.floor(Math.random() * (sparse ? 2 : 5));
    if (kind === 0) { // ピーヨ
      const n = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) { const s = t + i * 0.32; this._tone(out, { f0: 3600, f1: 2300, start: s, dur: 0.22, gain: g, pan }); }
    } else if (kind === 1) { // チチチ（さえずり）
      const n = 6 + Math.floor(Math.random() * 8), base = rand(4000, 5200);
      for (let i = 0; i < n; i++) { const s = t + i * 0.07; this._tone(out, { f0: base * (i % 2 ? 1.1 : 1), f1: base * 0.85, start: s, dur: 0.05, gain: g * 0.7, pan }); }
    } else if (kind === 2) { // ウグイス「ホー…ホケキョ」
      this._tone(out, { f0: 820, f1: 900, start: t, dur: 1.1, gain: g * 0.9, pan, attack: 0.25 });
      const s = t + 1.3;
      this._tone(out, { f0: 1500, f1: 1350, start: s, dur: 0.12, gain: g, pan });
      this._tone(out, { f0: 2100, f1: 1800, start: s + 0.16, dur: 0.12, gain: g, pan });
      this._tone(out, { f0: 1700, f1: 2600, start: s + 0.32, dur: 0.38, gain: g, pan });
    } else if (kind === 3) { // ツィー
      for (let i = 0; i < 2; i++) this._tone(out, { f0: 6400, f1: 6000, start: t + i * 0.25, dur: 0.15, gain: g * 0.5, pan });
    } else { // 遠くのキツツキ
      for (let i = 0; i < 14; i++) {
        const s = t + i * 0.055;
        const src = this._src(this.white, false), f = this._filter('bandpass', 1100, 4), gg = this._gain(0), p = this._pan(pan);
        gg.gain.setValueAtTime(0, s); gg.gain.linearRampToValueAtTime(0.05 * dist, s + 0.003); gg.gain.exponentialRampToValueAtTime(0.0001, s + 0.04);
        src.connect(f); f.connect(gg); gg.connect(p); p.connect(out); src.start(s, Math.random()); src.stop(s + 0.06);
      }
    }
  }

  _minmin(out) {
    const c = this.ctx, t = c.currentTime + 0.05, pan = rand(-0.8, 0.8), dist = rand(0.4, 1);
    const src = this._src(this.white, false), f = this._filter('bandpass', rand(3400, 4200), 9), g = this._gain(0), p = this._pan(pan);
    src.connect(f); f.connect(g); g.connect(p); p.connect(out);
    const am = c.createOscillator(), ag = this._gain(0.35); am.frequency.value = 90; am.connect(ag); ag.connect(g.gain);
    // 「ミーン」と長く鳴いてから「ミンミンミン」
    const pulses = [[0, 1.1], [1.25, 0.22], [1.55, 0.22], [1.85, 0.22], [2.15, 0.22], [2.45, 0.5]];
    g.gain.setValueAtTime(0, t);
    for (const [st, du] of pulses) {
      g.gain.linearRampToValueAtTime(0, t + st);
      g.gain.linearRampToValueAtTime(0.09 * dist, t + st + Math.min(0.08, du * 0.3));
      g.gain.linearRampToValueAtTime(0.07 * dist, t + st + du * 0.8);
      g.gain.linearRampToValueAtTime(0, t + st + du);
    }
    src.start(t, Math.random()); src.stop(t + 3.2); am.start(t); am.stop(t + 3.2);
  }

  _whistle(out) {
    const c = this.ctx, t = c.currentTime + 0.05;
    const src = this._src(this.pink, false), f = this._filter('bandpass', 700, 14), g = this._gain(0);
    f.frequency.setValueAtTime(rand(500, 700), t); f.frequency.linearRampToValueAtTime(rand(800, 1100), t + 2); f.frequency.linearRampToValueAtTime(rand(500, 700), t + 4);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06, t + 1.5); g.gain.linearRampToValueAtTime(0, t + 4.2);
    src.connect(f); f.connect(g); g.connect(out); src.start(t, Math.random()); src.stop(t + 4.4);
  }

  _chirp(out) {
    const t = this.ctx.currentTime + 0.02, pan = rand(-1, 1), dist = rand(0.15, 0.45);
    const n = 1 + Math.floor(Math.random() * 4), base = rand(3200, 6500);
    for (let i = 0; i < n; i++) this._tone(out, { f0: base * rand(0.95, 1.1), f1: base * rand(0.7, 1.2), start: t + i * rand(0.06, 0.12), dur: rand(0.04, 0.09), gain: 0.03 * dist, pan });
  }

  _cuckoo(out) {
    const t = this.ctx.currentTime + 0.05, pan = rand(-0.9, 0.9), dist = rand(0.35, 0.7);
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const s = t + i * 0.75;
      this._tone(out, { f0: 720, f1: 700, start: s, dur: 0.22, gain: 0.07 * dist, pan, attack: 0.03 });
      this._tone(out, { f0: 580, f1: 560, start: s + 0.26, dur: 0.32, gain: 0.07 * dist, pan, attack: 0.03 });
    }
  }

  _crow(out) {
    const t = this.ctx.currentTime + 0.05, pan = rand(-0.9, 0.9), dist = rand(0.3, 0.7);
    const n = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) {
      const s = t + i * 0.55;
      const o = this.ctx.createOscillator(), f = this._filter('bandpass', 1100, 2.5), g = this._gain(0), p = this._pan(pan);
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(560, s); o.frequency.linearRampToValueAtTime(620, s + 0.08); o.frequency.exponentialRampToValueAtTime(430, s + 0.38);
      g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.04 * dist, s + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.42);
      o.connect(f); f.connect(g); g.connect(p); p.connect(out); o.start(s); o.stop(s + 0.45);
    }
  }

  _skylark(out) {
    const t = this.ctx.currentTime + 0.05, pan = rand(-0.7, 0.7), dist = rand(0.3, 0.8);
    const n = 30 + Math.floor(Math.random() * 30);
    for (let i = 0; i < n; i++) {
      const s = t + i * rand(0.05, 0.09), f = rand(2800, 5200);
      this._tone(out, { f0: f, f1: f * rand(0.85, 1.15), start: s, dur: 0.06, gain: 0.03 * dist, pan });
    }
  }

  _gull(out) {
    const t = this.ctx.currentTime + 0.05, pan = rand(-0.8, 0.8), dist = rand(0.3, 0.9);
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const s = t + i * 0.42;
      const o = this.ctx.createOscillator(), f = this._filter('bandpass', 1500, 2), g = this._gain(0), p = this._pan(pan);
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(1150, s); o.frequency.linearRampToValueAtTime(1450, s + 0.08); o.frequency.exponentialRampToValueAtTime(900, s + 0.32);
      g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.03 * dist, s + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.34);
      o.connect(f); f.connect(g); g.connect(p); p.connect(out); o.start(s); o.stop(s + 0.4);
    }
  }

  // ---------------- 馬の音 ----------------
  // ---------------- 蹄の音 ----------------
  // 音程のはっきりした成分（発振器・鋭い共鳴）は電子音っぽく聞こえるため使わず、
  // 「短い雑音を、ゆるい共鳴のフィルタに通して素早く減衰させる」ことで叩いた音を作る。
  // スタイルごとに「カ（当たり）」「ポ（胴鳴り）」「ド（重み）」の配分を変える。
  static HOOF_STYLES = {
    pavement: { label: 'A カポカポ', desc: '舗装路の硬い二段の音',
      ka: [1900, 2.2, 0.9, 0.012], po: [720, 2.4, 1.0, 0.035], gap: 0.026, low: [260, 0.55, 0.04], click: 0.35 },
    coconut: { label: 'B ポクポク', desc: '木を打ち合わせたような音',
      ka: [1250, 3.2, 0.75, 0.018], po: [560, 3.4, 1.1, 0.045], gap: 0.03, low: [220, 0.35, 0.04], click: 0.15 },
    cobble: { label: 'C カツカツ', desc: '蹄鉄が石畳に当たる乾いた音',
      ka: [2600, 2.0, 1.0, 0.01], po: [1100, 2.2, 0.6, 0.025], gap: 0.02, low: [300, 0.35, 0.03], click: 0.6 },
    dirt: { label: 'D ドッドッ', desc: '土の道の重くこもった音',
      ka: [900, 1.6, 0.35, 0.015], po: [340, 1.8, 0.9, 0.055], gap: 0.03, low: [210, 1.8, 0.085], click: 0.08 },
  };

  setHoofStyle(id) { this.hoofStyle = AudioManager.HOOF_STYLES[id] ? id : 'pavement'; }

  // pitch は蹄ごとの高さの違い（リズム感を出す）
  // boom: 低音を上乗せする量（「パカラッ」の「パ」などに使う）
  hoof(surface, intensity = 1, pan = 0, pitch = 1, when = 0, boom = 0) {
    if (!this.ready || this.ctx.state !== 'running') return;
    const c = this.ctx, t0 = (when || c.currentTime) + 0.005;
    const S = AudioManager.HOOF_STYLES[this.hoofStyle || 'pavement'];
    const out = this._pan(pan); out.connect(this.busHoof);
    const send = this._gain(0.2); out.connect(send); send.connect(this.reverb);
    const v = intensity * rand(0.85, 1.08);
    // 地面：hard は「カ」の強さ、muf はこもり具合（ローパスの周波数）
    const G = {
      dirt: { hard: 0.9, muf: 9000 }, rock: { hard: 1.0, muf: 12000 }, gravel: { hard: 0.85, muf: 8000 },
      grass: { hard: 0.45, muf: 2800 }, leaves: { hard: 0.5, muf: 3200 }, sand: { hard: 0.3, muf: 1800 }, water: { hard: 0.15, muf: 1500 },
      snow: { hard: 0.3, muf: 2200 },
      wood: { hard: 1.0, muf: 7000 },
    }[surface] || { hard: 0.7, muf: 6000 };
    const muf = this._filter('lowpass', G.muf, 0.6); muf.connect(out);
    const pj = pitch * rand(0.93, 1.07);
    // 雑音を短く鳴らして、ゆるい共鳴を通す（指数関数的に減衰）
    const hit = (buf, type, freq, Q, g, decay, delay, dest = muf) => {
      const st = t0 + delay;
      const src = this._src(buf, false), f = this._filter(type, freq, Q), gg = this._gain(0);
      gg.gain.setValueAtTime(0, st);
      gg.gain.linearRampToValueAtTime(g * v, st + 0.0012);
      gg.gain.setTargetAtTime(0, st + 0.0012, decay / 3);
      src.connect(f); f.connect(gg); gg.connect(dest);
      src.start(st, Math.random() * 3); src.stop(st + decay * 2.5 + 0.03);
    };
    const gap = S.gap * rand(0.8, 1.2);
    // カ（蹄の先が当たる）
    hit(this.white, 'bandpass', S.ka[0] * pj, S.ka[1], S.ka[2] * 4.5 * G.hard, S.ka[3] * rand(0.85, 1.15), 0);
    hit(this.white, 'highpass', 4000, 0.7, S.click * 0.7 * G.hard, 0.004, 0);
    // ポ（蹄全体が着地する胴鳴り）
    hit(this.white, 'bandpass', S.po[0] * pj, S.po[1], S.po[2] * 4.5 * (0.5 + 0.5 * G.hard), S.po[3] * rand(0.85, 1.15), gap);
    hit(this.pink, 'bandpass', S.po[0] * 1.7 * pj, 2, S.po[2] * 1.2 * G.hard, S.po[3] * 0.6, gap + 0.002);
    // ド（重み）
    hit(this.brown, 'lowpass', S.low[0], 0.8, S.low[1] * 0.6, S.low[2], gap, out);
    if (boom > 0) {
      // 深い「ドン」（イヤホン向け）と、スマホのスピーカーでも聞こえる帯域の胴鳴り
      hit(this.brown, 'lowpass', 150, 0.9, 1.35 * boom, 0.11, gap * 0.6, out);
      hit(this.pink, 'bandpass', 240, 1.4, 1.15 * boom, 0.08, gap * 0.6, out);
    }
    // 地面の質感
    switch (surface) {
      case 'grass': hit(this.white, 'highpass', 3500, 0.7, 0.05, 0.05, 0.01, out); break;
      case 'leaves': for (let i = 0; i < 3; i++) hit(this.white, 'bandpass', rand(2500, 5000), 2, 0.07, 0.015, 0.01 + i * 0.012, out); break;
      case 'sand': hit(this.pink, 'lowpass', 500, 0.6, 0.25, 0.06, 0, out); break;
      case 'wood': // 橋の板の中空な「コトッ」
        hit(this.white, 'bandpass', 360 * pj, 4, 2.6, 0.07, gap, out);
        hit(this.brown, 'lowpass', 200, 0.8, 0.5, 0.06, gap, out);
        break;
      case 'snow': // 雪を踏みしめる「ギュッ」
        hit(this.pink, 'lowpass', 800, 0.7, 0.35, 0.05, 0, out);
        for (let i = 0; i < 7; i++) hit(this.white, 'bandpass', rand(1400, 3400), 3, 0.16, 0.012, 0.008 + i * 0.011 + Math.random() * 0.008, out);
        break;
      case 'gravel': for (let i = 0; i < 5; i++) hit(this.white, 'bandpass', rand(1800, 4000), 2.5, 0.08, 0.012, i * 0.01 + Math.random() * 0.02, out); break;
      case 'water': {
        const src = this._src(this.white, false), f = this._filter('bandpass', 700, 1.2), gg = this._gain(0);
        gg.gain.setValueAtTime(0, t0); gg.gain.linearRampToValueAtTime(0.35 * v, t0 + 0.004); gg.gain.setTargetAtTime(0, t0 + 0.01, 0.08);
        f.frequency.setValueAtTime(700, t0); f.frequency.exponentialRampToValueAtTime(2600, t0 + 0.2);
        src.connect(f); f.connect(gg); gg.connect(out); src.start(t0, Math.random()); src.stop(t0 + 0.5);
        break;
      }
      default: break;
    }
  }

  // 試聴：常歩と駈歩のリズムで数歩鳴らす
  previewHoof(style) {
    if (!this.ready) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    const prev = this.hoofStyle;
    this.setHoofStyle(style);
    const t = this.ctx.currentTime + 0.05;
    // 常歩：「パカラッ」をゆっくり6回（0.5秒ごと）
    const wg = [[0, 1.0, 1.0, 0.5], [0.095, 1.12, 0.8, 0], [0.19, 0.95, 0.68, 0]];
    for (let k = 0; k < 6; k++) wg.forEach(([d, p, a, bm], i) => this.hoof('dirt', 0.62 * a, (i % 2 ? 0.18 : -0.18), p, t + k * 0.55 + d + Math.random() * 0.012, bm));
    // 駈歩「パ・カ・ラッ」を4回
    const can = [0, 0.091, 0.182], cp = [1.0, 1.14, 0.94], ca = [1.5, 1.35, 1.23], cb = [1, 0, 0];
    for (let k = 0; k < 4; k++) can.forEach((d, i) => this.hoof('dirt', ca[i], (i % 2 ? 0.18 : -0.18), cp[i], t + 3.6 + k * 0.57 + d, cb[i]));
    this.hoofStyle = prev;
    this.setHoofStyle(style);
  }

  breath(intensity = 1) {
    if (!this.ready || this.ctx.state !== 'running') return;
    const c = this.ctx, t = c.currentTime;
    const s = this._src(this.pink, false), f = this._filter('bandpass', rand(450, 650), 0.9), g = this._gain(0);
    const dur = 0.28;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16 * intensity, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    f.frequency.setValueAtTime(800, t); f.frequency.exponentialRampToValueAtTime(380, t + dur);
    s.connect(f); f.connect(g); g.connect(this.busHoof); s.start(t, Math.random() * 3); s.stop(t + dur + 0.05);
  }

  snort() {
    if (!this.ready || this.ctx.state !== 'running') return;
    const c = this.ctx, t = c.currentTime;
    const s = this._src(this.white, false), f = this._filter('bandpass', 900, 0.8), g = this._gain(0);
    const lfo = c.createOscillator(), lg = this._gain(0.5);
    lfo.frequency.value = 32; lfo.connect(lg); lg.connect(g.gain);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22, t + 0.04); g.gain.linearRampToValueAtTime(0.12, t + 0.3); g.gain.linearRampToValueAtTime(0.0, t + 0.55);
    f.frequency.setValueAtTime(1200, t); f.frequency.exponentialRampToValueAtTime(500, t + 0.5);
    s.connect(f); f.connect(g); g.connect(this.busHoof);
    s.start(t, Math.random()); s.stop(t + 0.6); lfo.start(t); lfo.stop(t + 0.6);
  }

  // ---------------- 効果音 ----------------
  _bell(freq, start, dur, gain, out = this.busSfx) {
    for (const [m, g] of [[1, 1], [2.01, 0.35], [3.02, 0.15], [4.1, 0.08]]) this._tone(out, { f0: freq * m, start, dur: dur / Math.sqrt(m), gain: gain * g, attack: 0.004 });
  }

  pickup(rarity = 'COMMON') {
    if (!this.ready) return;
    const t = this.ctx.currentTime + 0.01;
    if (rarity === 'COMMON') { this._bell(1046, t, 0.5, 0.07); this._bell(1568, t + 0.08, 0.6, 0.06); }
    else if (rarity === 'UNCOMMON') { [1046, 1318, 1568].forEach((f, i) => this._bell(f, t + i * 0.08, 0.7, 0.065)); }
    else if (rarity === 'RARE') { [880, 1108, 1318, 1760].forEach((f, i) => this._bell(f, t + i * 0.09, 0.9, 0.065)); }
    else { this.legendary(); }
  }

  munch() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      const s = this._src(this.white, false), f = this._filter('bandpass', rand(1200, 2400), 1.5), g = this._gain(0), st = t + 0.15 + i * 0.22;
      g.gain.setValueAtTime(0, st); g.gain.linearRampToValueAtTime(0.12, st + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, st + 0.12);
      s.connect(f); f.connect(g); g.connect(this.busSfx); s.start(st, Math.random() * 3); s.stop(st + 0.15);
    }
    this._bell(784, t + 0.05, 0.6, 0.05); this._bell(1175, t + 0.18, 0.8, 0.05);
  }

  discovery() {
    if (!this.ready) return;
    const t = this.ctx.currentTime + 0.25;
    [1318, 1568, 2093].forEach((f, i) => this._bell(f, t + i * 0.11, 1.0, 0.05));
  }

  legendary() {
    if (!this.ready) return;
    const t = this.ctx.currentTime + 0.02;
    const notes = [523, 659, 784, 1046, 1318, 1568, 2093];
    notes.forEach((f, i) => this._bell(f, t + i * 0.07, 1.6, 0.05));
    [523, 659, 784].forEach((f) => this._tone(this.busSfx, { f0: f, start: t + 0.5, dur: 2.2, gain: 0.03, attack: 0.3 }));
    const s = this._src(this.white, false), hp = this._filter('highpass', 6000), g = this._gain(0);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.04, t + 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
    s.connect(hp); hp.connect(g); g.connect(this.busSfx); s.start(t); s.stop(t + 2.5);
  }

  complete() {
    if (!this.ready) return;
    const t = this.ctx.currentTime + 0.05;
    [[523, 0], [659, 0.15], [784, 0.3], [1046, 0.5], [784, 0.7], [1046, 0.85]].forEach(([f, d]) => this._bell(f, t + d, 1.4, 0.06));
    [261, 392, 523].forEach((f) => this._tone(this.busSfx, { f0: f, start: t + 0.85, dur: 2.5, gain: 0.04, attack: 0.1, type: 'triangle' }));
  }

  growth() {
    if (!this.ready) return;
    const t = this.ctx.currentTime + 0.02;
    [784, 988, 1175, 1568].forEach((f, i) => this._bell(f, t + i * 0.06, 0.7, 0.05));
  }

  tap() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this._tone(this.busSfx, { f0: 1800, f1: 1200, start: t, dur: 0.06, gain: 0.04, attack: 0.002 });
  }
}

export const audio = new AudioManager();
