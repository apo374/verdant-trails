// ============================================================
//  入力管理：タッチ（マルチタッチ）・キーボード・マウス
// ============================================================

export class Input {
  constructor(root) {
    this.root = root;               // ゲーム画面の要素
    this.enabled = false;
    this.moveX = 0; this.moveY = 0; // ジョイスティック -1..1（上が+）
    this.lookDX = 0; this.lookDY = 0;
    this.dash = false;
    this.pickQueued = false;
    this.menuQueued = false;
    this.lastLookTime = 0;
    this.keys = new Set();
    this.joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
    this.look = { id: null, x: 0, y: 0 };
    this.mouse = { down: false, x: 0, y: 0 };
    this.dashPointer = null; this.dashDownAt = 0; this.dashWasOn = false;

    this.joyBase = root.querySelector('#joy');
    this.joyKnob = root.querySelector('#joy-knob');
    this.dashBtn = root.querySelector('#btn-dash');
    this.pickBtn = root.querySelector('#btn-pick');
    this.menuBtn = root.querySelector('#btn-menu');
    this.touchLayer = root.querySelector('#touch-layer');
    this._bind();
  }

  _bind() {
    const tl = this.touchLayer;
    tl.addEventListener('pointerdown', (e) => this._down(e));
    window.addEventListener('pointermove', (e) => this._move(e), { passive: false });
    window.addEventListener('pointerup', (e) => this._up(e));
    window.addEventListener('pointercancel', (e) => this._up(e));

    // ダッシュ：タップで切替、長押し中は押している間だけ
    this.dashBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      this.dashPointer = e.pointerId; this.dashDownAt = performance.now();
      this.dashWasOn = this.dash; this.dash = true;
      this.dashBtn.setPointerCapture?.(e.pointerId);
    });
    const dashUp = (e) => {
      if (e.pointerId !== this.dashPointer) return;
      this.dashPointer = null;
      const held = performance.now() - this.dashDownAt;
      if (held > 380) this.dash = false;             // 長押し → 離したら解除
      else if (this.dashWasOn) this.dash = false;    // ON中のタップ → 解除
    };
    this.dashBtn.addEventListener('pointerup', dashUp);
    this.dashBtn.addEventListener('pointercancel', dashUp);

    this.pickBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.pickQueued = true; });
    this.menuBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.menuQueued = true; });

    window.addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      this.keys.add(e.code);
      if (e.code === 'KeyE' || e.code === 'Enter') this.pickQueued = true;
      if (e.code === 'Escape' || e.code === 'KeyM') this.menuQueued = true;
      if (/Arrow|Space/.test(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this._resetJoy(); this.look.id = null; this.mouse.down = false; });
  }

  _down(e) {
    if (!this.enabled) return;
    e.preventDefault();
    const w = window.innerWidth;
    if (e.pointerType === 'mouse') {
      this.mouse.down = true; this.mouse.x = e.clientX; this.mouse.y = e.clientY;
      return;
    }
    if (e.clientX < w * 0.42 && this.joy.id === null) {
      this.joy.id = e.pointerId;
      this.joy.ox = e.clientX; this.joy.oy = e.clientY;
      this.joy.x = e.clientX; this.joy.y = e.clientY;
      this.joyBase.style.left = e.clientX + 'px';
      this.joyBase.style.top = e.clientY + 'px';
      this.joyBase.classList.add('active');
      this._updateJoy();
    } else if (this.look.id === null) {
      this.look.id = e.pointerId; this.look.x = e.clientX; this.look.y = e.clientY;
    }
  }

  _move(e) {
    if (!this.enabled) return;
    if (e.pointerId === this.joy.id) {
      e.preventDefault();
      this.joy.x = e.clientX; this.joy.y = e.clientY; this._updateJoy();
    } else if (e.pointerId === this.look.id) {
      e.preventDefault();
      this.lookDX += e.clientX - this.look.x; this.lookDY += e.clientY - this.look.y;
      this.look.x = e.clientX; this.look.y = e.clientY;
      this.lastLookTime = performance.now();
    } else if (e.pointerType === 'mouse' && this.mouse.down) {
      this.lookDX += (e.clientX - this.mouse.x) * 0.8; this.lookDY += (e.clientY - this.mouse.y) * 0.8;
      this.mouse.x = e.clientX; this.mouse.y = e.clientY;
      this.lastLookTime = performance.now();
    }
  }

  _up(e) {
    if (e.pointerId === this.joy.id) this._resetJoy();
    if (e.pointerId === this.look.id) this.look.id = null;
    if (e.pointerType === 'mouse') this.mouse.down = false;
  }

  _updateJoy() {
    const R = Math.min(70, window.innerHeight * 0.13);
    let dx = this.joy.x - this.joy.ox, dy = this.joy.y - this.joy.oy;
    const len = Math.hypot(dx, dy);
    if (len > R) { dx *= R / len; dy *= R / len; }
    this.joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    this.moveX = dx / R; this.moveY = -dy / R;
  }

  _resetJoy() {
    this.joy.id = null; this.moveX = 0; this.moveY = 0;
    this.joyKnob.style.transform = 'translate(0px, 0px)';
    this.joyBase.style.left = ''; this.joyBase.style.top = '';
    this.joyBase.classList.remove('active');
  }

  // 1フレーム分の入力をまとめて返す
  read() {
    let mx = this.moveX, my = this.moveY, kbd = false;
    const k = this.keys;
    const fwd = k.has('KeyW') || k.has('ArrowUp'), back = k.has('KeyS') || k.has('ArrowDown');
    const left = k.has('KeyA') || k.has('ArrowLeft'), right = k.has('KeyD') || k.has('ArrowRight');
    if (fwd || back || left || right) {
      kbd = true;
      my = fwd ? (k.has('Space') ? 1.0 : 0.55) : back ? -0.6 : 0;
      mx = (right ? 1 : 0) - (left ? 1 : 0);
      if (!fwd && !back) mx *= 0.9;
    }
    const dash = this.dash || k.has('ShiftLeft') || k.has('ShiftRight');
    const out = {
      moveX: mx, moveY: my, keyboard: kbd, dash,
      lookDX: this.lookDX, lookDY: this.lookDY,
      pick: this.pickQueued, menu: this.menuQueued,
      lookActive: performance.now() - this.lastLookTime < 120 || this.look.id !== null || this.mouse.down,
      lastLookTime: this.lastLookTime,
    };
    this.lookDX = 0; this.lookDY = 0; this.pickQueued = false; this.menuQueued = false;
    return out;
  }

  setEnabled(on) {
    this.enabled = on;
    if (!on) { this._resetJoy(); this.look.id = null; this.dash = false; this.keys.clear(); this.mouse.down = false; }
    this.dashBtn.classList.toggle('on', false);
  }
}
