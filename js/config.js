// ============================================================
//  ゲーム全体の設定値（バランス調整はこのファイルで一元管理）
// ============================================================

export const GAME = {
  // 仮タイトル。ここを書き換えるとタイトル画面・タブ名に反映される
  title: 'Verdant Trails',
  subtitle: '— 愛馬と巡る、静かな自然の旅 —',
  saveKey: 'verdant-trails.save',
  saveVersion: 1,
};

// 歩様（移動状態）ごとの速度[m/s]と演出パラメータ
export const GAITS = {
  stop:   { speed: 0.0, strideHz: 0.0,  bob: 0.000, sway: 0.000, headNod: 0.00 },
  walk:   { speed: 2.0, strideHz: 0.95, bob: 0.018, sway: 0.010, headNod: 0.050 },
  trot:   { speed: 4.3, strideHz: 1.45, bob: 0.034, sway: 0.006, headNod: 0.020 },
  canter: { speed: 8.6, strideHz: 1.75, bob: 0.050, sway: 0.008, headNod: 0.085 },
};

export const MOVE = {
  accel: 2.6,          // 加速度 [m/s^2]
  decel: 4.2,          // 減速度 [m/s^2]
  backSpeed: 0.9,      // 後退速度
  turnRateWalk: 1.25,  // 低速時の最大旋回速度 [rad/s]
  turnRateFast: 0.80,  // 高速時の最大旋回速度
  turnInPlace: 0.9,    // 停止時のその場旋回
  walkThreshold: 0.12, // ジョイスティック入力の不感帯
  trotThreshold: 0.72, // これ以上倒すと速歩
  bodyRadius: 0.95,    // 衝突判定半径
  maxSlope: 0.95,      // これ以上の勾配は登れない
  wadeDepth: 0.75,     // この水深までは浅瀬として進める
  eyeHeight: 2.35,     // 騎乗時の目線の高さ
  lookYawLimit: Math.PI * 0.80,
  lookPitchMin: -1.05,
  lookPitchMax: 0.85,
  autoRecenterDelay: 2.8, // 視点入力が止まってから自動復帰するまで[s]
};

export const STAMINA = {
  initialMax: 100,
  regenStop: 9,        // 停止時の回復量 [/s]
  regenWalk: 0,        // 常歩は消費なし
  drainTrot: 2.2,      // 速歩の消費 [/s]
  drainCanter: 9.0,    // 駈歩の消費 [/s]
  resumeThreshold: 12, // 0になった後、この値まで回復すると再び走れる
};

// 馬の成長（能力値には必ず上限を設ける）
export const GROWTH = {
  maxStaminaCap: 200,
  goldenAppleBonus: 10,       // 金色のりんご1個あたりの最大スタミナ増加
  distanceStepMeters: 800,    // この距離を走るごとに成長
  distanceStaminaBonus: 2,    // 1ステップあたり最大スタミナ+2
  distanceStaminaCap: 40,     // 走行距離による最大スタミナ増加の上限
  distanceSpeedBonus: 0.08,   // 1ステップあたり駈歩速度+0.08 m/s
  speedBonusCap: 1.6,         // 速度上昇の上限
  affectionCap: 100,
  affectionPerFeed: 1.5,      // 回復アイテムを食べさせたとき
  affectionPerDiscovery: 0.6, // 新しい発見をしたとき
  affectionPerKm: 1.0,        // 1km走るごと
  // 親密度による効果（最大値時）
  affectionRegenBonus: 0.5,   // スタミナ回復 +50%
  affectionDrainCut: 0.25,    // ダッシュ消費 -25%
};

export const ITEMS = {
  pickupRadius: 3.6,
  hintDistance: 35,
  // レア度ごとの演出・配置ルール
  rarity: {
    COMMON:    { label: 'COMMON',    color: '#d9d4c3', minPathDist: 0,  maxPathDist: 22, sparkle: 0.55, order: 0 },
    UNCOMMON:  { label: 'UNCOMMON',  color: '#8fd19e', minPathDist: 4,  maxPathDist: 40, sparkle: 0.50, order: 1 },
    RARE:      { label: 'RARE',      color: '#7fb6ff', minPathDist: 10, maxPathDist: 80, sparkle: 0.45, order: 2 },
    LEGENDARY: { label: 'LEGENDARY', color: '#f2c86b', minPathDist: 18, maxPathDist: 999, sparkle: 0.40, order: 3 },
  },
};

export const QUALITY = {
  low:  { pixelRatio: 1.0, far: 190, grass: 2200, treeScale: 0.65, terrainSeg: 110, fogScale: 0.85, clouds: false },
  mid:  { pixelRatio: 1.5, far: 260, grass: 4400, treeScale: 0.85, terrainSeg: 150, fogScale: 1.0,  clouds: true },
  high: { pixelRatio: 2.0, far: 340, grass: 8000, treeScale: 1.0,  terrainSeg: 190, fogScale: 1.15, clouds: true },
};

export const DEFAULT_SETTINGS = {
  masterVolume: 0.9,
  ambienceVolume: 0.8,
  hoofVolume: 0.8,
  sfxVolume: 0.8,
  cameraSensitivity: 1.0,
  cameraShake: 0.7,
  quality: 'mid',
  autoRecenter: true,
  exploreHint: true,
  hoofStyle: 'pavement',
};

export const WORLD = {
  size: 380,        // 地形の一辺 [m]
  playRadius: 168,  // 移動可能範囲（正方形の半辺）
};
