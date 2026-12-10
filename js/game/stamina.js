// スタミナ管理
import { STAMINA, GROWTH } from '../config.js?v=20261211-002149';

export class StaminaSystem {
  constructor(max) {
    this.max = max;
    this.value = max;
    this.exhausted = false; // 0になった後、一定量回復するまで走れない
  }

  setMax(max, refill = false) {
    this.max = max;
    if (refill) this.value = max;
    this.value = Math.min(this.value, this.max);
  }

  // gait: 'stop' | 'walk' | 'trot' | 'canter'、affection01: 0..1
  update(dt, gait, speedRatio, affection01) {
    const regenBonus = 1 + GROWTH.affectionRegenBonus * affection01;
    const drainCut = 1 - GROWTH.affectionDrainCut * affection01;
    let d = 0;
    if (gait === 'stop') d = STAMINA.regenStop * regenBonus;
    else if (gait === 'walk') d = STAMINA.regenWalk;
    else if (gait === 'trot') d = -STAMINA.drainTrot * speedRatio;
    else if (gait === 'canter') d = -STAMINA.drainCanter * speedRatio * drainCut;
    this.value = Math.max(0, Math.min(this.max, this.value + d * dt));
    if (this.value <= 0.01) this.exhausted = true;
    if (this.exhausted && this.value >= STAMINA.resumeThreshold) this.exhausted = false;
  }

  canRun() { return !this.exhausted && this.value > 0.5; }

  recover(amount) {
    const before = this.value;
    this.value = Math.min(this.max, this.value + amount);
    if (this.value >= STAMINA.resumeThreshold) this.exhausted = false;
    return this.value - before;
  }

  get ratio() { return this.max > 0 ? this.value / this.max : 0; }
}
