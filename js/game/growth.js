// 馬の成長管理（能力値・親密度・累計記録）
import { GROWTH, STAMINA, GAITS } from '../config.js?v=20261210-182902';
import { saveManager } from '../core/save.js?v=20261210-182902';

export class HorseGrowth {
  get h() { return saveManager.data.horse; }

  get maxStamina() {
    const h = this.h;
    return Math.min(GROWTH.maxStaminaCap, STAMINA.initialMax + h.goldenBonus + h.distanceBonus);
  }
  get canterSpeed() { return GAITS.canter.speed + Math.min(GROWTH.speedBonusCap, this.h.speedBonus); }
  get affection01() { return Math.min(1, this.h.affection / GROWTH.affectionCap); }

  affectionLabel() {
    const a = this.h.affection;
    if (a >= 90) return '最高の相棒';
    if (a >= 70) return '固い絆';
    if (a >= 45) return '信頼している';
    if (a >= 20) return '打ち解けてきた';
    return 'はじめまして';
  }

  addAffection(v) {
    const h = this.h;
    h.affection = Math.min(GROWTH.affectionCap, h.affection + v);
  }

  // 走行距離を加算し、成長が起きたら内容を返す
  addDistance(m) {
    const h = this.h;
    const before = h.distance;
    h.distance += m;
    const events = [];
    // 1kmごとに親密度
    if (Math.floor(h.distance / 1000) > Math.floor(before / 1000)) this.addAffection(GROWTH.affectionPerKm);
    const steps = Math.floor(h.distance / GROWTH.distanceStepMeters);
    while (h.growthSteps < steps) {
      h.growthSteps++;
      const sBefore = this.maxStamina, vBefore = this.canterSpeed;
      h.distanceBonus = Math.min(GROWTH.distanceStaminaCap, h.distanceBonus + GROWTH.distanceStaminaBonus);
      h.speedBonus = Math.min(GROWTH.speedBonusCap, h.speedBonus + GROWTH.distanceSpeedBonus);
      if (this.maxStamina > sBefore || this.canterSpeed > vBefore) events.push({ stamina: this.maxStamina - sBefore, speed: this.canterSpeed - vBefore });
    }
    return events;
  }

  // 金色のりんご（配置キーごとに1回のみ）
  eatGoldenApple(key) {
    const h = this.h;
    if (h.goldenApples.includes(key)) return 0;
    h.goldenApples.push(key);
    const before = this.maxStamina;
    h.goldenBonus += GROWTH.goldenAppleBonus;
    return this.maxStamina - before;
  }

  nextGrowthProgress() {
    const h = this.h;
    const capped = h.distanceBonus >= GROWTH.distanceStaminaCap && h.speedBonus >= GROWTH.speedBonusCap;
    if (capped) return null;
    const step = GROWTH.distanceStepMeters;
    return (h.distance % step) / step;
  }
}

export const growth = new HorseGrowth();
