// ============================================================
//  プレイヤー（騎乗者と馬）の操作：歩様・旋回・衝突・視点・足音
// ============================================================
import * as THREE from '../../vendor/three.module.js?v=20261211-223232';
import { GAITS, MOVE, WORLD } from '../config.js?v=20261211-223232';
import { clamp, lerp, smoothstep } from '../world/noise.js?v=20261211-223232';

// 歩様ごとの蹄音のタイミング（1完歩を0..1としたときの位相、左右）
// 常歩の3連打：[秒, 高さ, 強さ, 低音]
const WALK_GROUP = [[0, 1.0, 1.0, 0.5], [0.095, 1.12, 0.8, 0], [0.19, 0.95, 0.68, 0]];

const FOOTFALLS = {
  // 常歩：1完歩に2回、「パカラッ」の3連打をまとめて鳴らす（間隔は時間で固定、下の WALK_GROUP）
  walk: [[0.0, -1], [0.5, 1]],
  trot: [[0.0, -1], [0.025, 1], [0.5, 1], [0.525, -1]],
  // 駈歩：「パ・カ・ラッ」の3拍＋空中にいる間の休み
  canter: [[0.0, -1], [0.16, 1], [0.32, -1]],
};

export class Player {
  constructor() {
    this.pos = new THREE.Vector3();
    this.yaw = 0; this.lookYaw = 0; this.lookPitch = -0.17;
    this.speed = 0; this.turnVel = 0; this.turnInput = 0;
    this.phase = 0;
    this.w = { stop: 1, walk: 0, trot: 0, canter: 0 };
    this.gait = 'stop';
    this.eyeY = 0; this.bodyPitch = 0; this.bodyRoll = 0;
    this.distAcc = 0;
    this.surface = 'grass';
    this.snortTimer = 12;
    this.wasCanter = 0;
    this.inWater = false;
    this.breathCount = 0;
  }

  place(x, z, yaw, terrain) {
    this.pos.set(x, 0, z); this.yaw = yaw; this.lookYaw = 0; this.lookPitch = -0.17;
    this.speed = 0; this.turnVel = 0; this.phase = 0;
    this.eyeY = terrain.heightAt(x, z) + MOVE.eyeHeight;
  }

  get forward() { return new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); }

  update(dt, inp, world, stamina, canterSpeed, settings, audio) {
    const terrain = world.terrain, recipe = world.recipe;
    // ---------- 意図する歩様 ----------
    let f = inp.moveY, tx = inp.moveX;
    const mag = Math.hypot(f, tx);
    let dash = inp.dash;
    if (f < -0.35) dash = false;
    let target = 'stop', backing = false;
    if (dash && f > -0.2) target = stamina.canRun() ? 'canter' : 'walk';
    else if (f > MOVE.walkThreshold) target = f >= MOVE.trotThreshold && stamina.canRun() ? 'trot' : 'walk';
    else if (f < -0.3) backing = true;
    if (this.inWater && target === 'canter') target = 'trot';
    let tSpeed = target === 'canter' ? canterSpeed : GAITS[target].speed;
    if (target === 'walk' && !inp.keyboard && !dash) tSpeed *= 0.65 + 0.35 * clamp((f - MOVE.walkThreshold) / (MOVE.trotThreshold - MOVE.walkThreshold), 0, 1);
    if (backing) tSpeed = -MOVE.backSpeed;
    if (this.inWater) tSpeed = Math.min(tSpeed, GAITS.trot.speed * 0.75);
    const a = tSpeed > this.speed ? MOVE.accel * (target === 'canter' ? 1.25 : 1) : MOVE.decel;
    this.speed += clamp(tSpeed - this.speed, -a * dt, a * dt);

    // ---------- 旋回 ----------
    const sAbs = Math.abs(this.speed);
    let rate;
    if (sAbs < 0.3) rate = MOVE.turnInPlace;
    else rate = lerp(MOVE.turnRateWalk, MOVE.turnRateFast, clamp((sAbs - GAITS.walk.speed) / (canterSpeed - GAITS.walk.speed), 0, 1));
    const deadX = Math.abs(tx) < 0.08 ? 0 : tx;
    const tTurn = -deadX * rate * (this.speed < -0.1 ? -1 : 1);
    this.turnVel = lerp(this.turnVel, tTurn, 1 - Math.exp(-dt * 5));
    this.yaw += this.turnVel * dt;
    this.turnInput = this.turnVel / Math.max(0.01, rate);

    // ---------- 移動と衝突 ----------
    const fw = this.forward;
    const old = this.pos.clone();
    let mx = fw.x * this.speed * dt, mz = fw.z * this.speed * dt;
    const nx = this.pos.x + mx, nz = this.pos.z + mz;
    // 急斜面：登る成分を取り除く
    const [gx, gz] = terrain.gradAt(nx, nz);
    const gl = Math.hypot(gx, gz);
    if (gl > MOVE.maxSlope && !terrain.onBridge(nx, nz) && !terrain.onBridge(this.pos.x, this.pos.z)) {
      const ux = gx / gl, uz = gz / gl, up = mx * ux + mz * uz;
      if (up > 0) { mx -= ux * up; mz -= uz * up; }
    }
    this.pos.x += mx; this.pos.z += mz;
    // 深い水には入れない
    const deep = (x, z) => !terrain.onBridge(x, z) && recipe.waterLevelAt(x, z) - terrain.heightAt(x, z) > MOVE.wadeDepth;
    if (deep(this.pos.x, this.pos.z)) {
      this.pos.copy(old);
      if (!deep(old.x + mx, old.z)) this.pos.x += mx;
      else if (!deep(old.x, old.z + mz)) this.pos.z += mz;
    }
    world.colliders.resolve(this.pos, MOVE.bodyRadius);
    const R = WORLD.playRadius;
    this.pos.x = clamp(this.pos.x, -R, R); this.pos.z = clamp(this.pos.z, -R, R);
    const moved = Math.hypot(this.pos.x - old.x, this.pos.z - old.z);
    const intended = Math.abs(this.speed * dt);
    if (intended > 1e-4 && moved < intended * 0.5) this.speed *= Math.pow(0.05, dt); // 障害物に阻まれたら減速

    // ---------- 歩様の重み・位相 ----------
    const s = Math.abs(this.speed);
    const W = GAITS.walk.speed, T = GAITS.trot.speed, C = canterSpeed;
    let wStop = 1 - smoothstep(0.05, 0.7, s);
    let wWalk = smoothstep(0.05, 0.7, s) * (1 - smoothstep(W * 1.15, T * 0.82, s));
    let wTrot = smoothstep(W * 1.15, T * 0.82, s) * (1 - smoothstep(T * 1.12, C * 0.78, s));
    let wCanter = smoothstep(T * 1.12, C * 0.78, s);
    const sum = wStop + wWalk + wTrot + wCanter || 1;
    this.w.stop = wStop / sum; this.w.walk = wWalk / sum; this.w.trot = wTrot / sum; this.w.canter = wCanter / sum;
    const ww = this.w;
    this.gait = ww.canter > 0.5 ? 'canter' : ww.trot > 0.5 ? 'trot' : ww.walk > 0.4 ? 'walk' : (s < 0.15 ? 'stop' : 'walk');
    // 速度に比例して完歩の頻度が変わる
    const hz = ww.walk * GAITS.walk.strideHz * clamp(s / W, 0.55, 1.2) + ww.trot * GAITS.trot.strideHz * clamp(s / T, 0.8, 1.15) + ww.canter * GAITS.canter.strideHz * clamp(s / C, 0.85, 1.12) + ww.stop * 0.6 * (s > 0.05 ? 1 : 0);
    const prevPhase = this.phase;
    this.phase = (this.phase + hz * dt) % 1;

    // ---------- 地形に沿った高さと傾き ----------
    const hC = terrain.groundAt(this.pos.x, this.pos.z);
    const hF = terrain.groundAt(this.pos.x + fw.x * 1.1, this.pos.z + fw.z * 1.1);
    const hB = terrain.groundAt(this.pos.x - fw.x * 1.1, this.pos.z - fw.z * 1.1);
    const rx = -fw.z, rz = fw.x;
    const hR = terrain.groundAt(this.pos.x + rx * 0.6, this.pos.z + rz * 0.6), hL = terrain.groundAt(this.pos.x - rx * 0.6, this.pos.z - rz * 0.6);
    const ground = (hC * 2 + hF + hB) / 4;
    this.eyeY = lerp(this.eyeY, ground + MOVE.eyeHeight, 1 - Math.exp(-dt * 10));
    this.bodyPitch = lerp(this.bodyPitch, Math.atan2(hF - hB, 2.2) * 0.75, 1 - Math.exp(-dt * 6));
    this.bodyRoll = lerp(this.bodyRoll, -Math.atan2(hR - hL, 1.2) * 0.35 - this.turnVel * s * 0.012, 1 - Math.exp(-dt * 5));
    const wl = recipe.waterLevelAt(this.pos.x, this.pos.z);
    this.inWater = wl - hC > 0.15;
    this.surface = terrain.surfaceAt(this.pos.x, this.pos.z);

    // ---------- 視点 ----------
    const sens = 0.0045 * settings.cameraSensitivity;
    this.lookYaw = clamp(this.lookYaw - inp.lookDX * sens, -MOVE.lookYawLimit, MOVE.lookYawLimit);
    this.lookPitch = clamp(this.lookPitch - inp.lookDY * sens, MOVE.lookPitchMin, MOVE.lookPitchMax);
    if (settings.autoRecenter && !inp.lookActive && performance.now() - inp.lastLookTime > MOVE.autoRecenterDelay * 1000 && s > 0.6) {
      const k = 1 - Math.exp(-dt * 0.9);
      this.lookYaw = lerp(this.lookYaw, 0, k);
      this.lookPitch = lerp(this.lookPitch, -0.17, k);
    }

    // ---------- 足音・息遣い ----------
    const gaitForSound = ww.canter > 0.5 ? 'canter' : ww.trot > 0.5 ? 'trot' : 'walk';
    if (s > 0.15 && audio) {
      const ff = FOOTFALLS[gaitForSound];
      const crossed = (p) => (prevPhase <= this.phase ? p > prevPhase && p <= this.phase : p > prevPhase || p <= this.phase);
      const inten = gaitForSound === 'canter' ? 1.5 : gaitForSound === 'trot' ? 0.82 : 0.62; // 駈歩は大きめ
      const surf = this.inWater ? 'water' : this.surface;
      const pitches = gaitForSound === 'canter' ? [1.0, 1.14, 0.94] : [1.0, 1.06, 1.08, 1.02];
      const accents = gaitForSound === 'canter' ? [1.0, 0.9, 0.82] : [1, 1, 1, 1];
      const booms = gaitForSound === 'canter' ? [1, 0, 0] : [0, 0, 0, 0];
      ff.forEach(([p, side], i) => {
        if (!crossed(p)) return;
        if (gaitForSound === 'walk') {
          // 「パ・カ・ラッ」を時間で固定した間隔で鳴らす（少しだけ揺らぎを入れる）
          const t0 = audio.ctx ? audio.ctx.currentTime : 0;
          WALK_GROUP.forEach(([dt, pt, ac, bm], k) => audio.hoof(surf, inten * ac * (0.92 + Math.random() * 0.12), (k % 2 ? -side : side) * 0.18, pt, t0 + dt + Math.random() * 0.012, bm));
          return;
        }
        audio.hoof(surf, inten * accents[i] * (0.92 + Math.random() * 0.12), side * 0.18, pitches[i], 0, booms[i]);
      });
      if (gaitForSound === 'canter' && crossed(0.46)) audio.breath(0.9);
      if (gaitForSound === 'trot' && crossed(0.3)) { this.breathCount++; if (this.breathCount % 2 === 0) audio.breath(0.45); }
    }
    this.wasCanter = ww.canter > 0.5 ? 3 : Math.max(0, this.wasCanter - dt);
    this.snortTimer -= dt;
    if (audio && ((this.snortTimer <= 0 && s < 0.5) || (this.wasCanter > 0 && this.wasCanter < 2.0 && s < 1.0 && !this._snorted))) {
      audio.snort(); this.snortTimer = 14 + Math.random() * 20; this._snorted = true;
    }
    if (ww.canter > 0.5) this._snorted = false;

    // 走行距離
    this.distAcc += moved;
    return { moved };
  }

  applyToRig(rig, camera, dt, shake) {
    rig.root.position.set(this.pos.x, this.eyeY, this.pos.z);
    rig.root.rotation.order = 'YXZ';
    rig.root.rotation.set(this.bodyPitch, this.yaw, this.bodyRoll);
    camera.rotation.order = 'YXZ';
    camera.rotation.set(this.lookPitch - this.bodyPitch * 0.6, this.lookYaw, -this.bodyRoll * 0.5);
    const targetFov = 62 + this.w.canter * 6 * (0.5 + shake * 0.5);
    camera.fov = lerp(camera.fov, targetFov, 1 - Math.exp(-dt * 2));
    camera.updateProjectionMatrix();
  }
}
