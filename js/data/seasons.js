// ============================================================
//  季節の定義：ステージ定義に上書きする空・色・植生・音の設定
//  spring は元のステージ定義そのまま
// ============================================================

export const SEASONS = {
  spring: { id: 'spring', name: '春', nameEn: 'SPRING' },
  summer: {
    id: 'summer', name: '夏', nameEn: 'SUMMER',
    sky: { top: '#2d6cd0', horizon: '#cfe4f0', clouds: 0.5, sunIntensityAdd: 0.25, sunElevAdd: 10, fogFarMul: 1.1 },
    palette: { grassA: '#4c7a26', grassB: '#78a233', floor: '#4f6a2c', floor2: '#40602a' },
    grassColor: ['#3f6e1f', '#a4c24e'],
    grassHeight: 1.2, grassDensity: 1.1,
    leafTint: 0.9,          // 葉の色を少し濃く
    ambience: { cicada: true },
  },
  winter: {
    id: 'winter', name: '冬', nameEn: 'WINTER',
    sky: {
      top: '#7d9cc4', horizon: '#e3eaef', sun: '#fff0dc', sunIntensity: 1.9, sunElev: 24,
      hemiSky: '#dfe8f5', hemiGround: '#b7c0c8', hemiIntensity: 1.3, fog: '#dce3e9', fogNear: 12, fogFarMul: 0.72, clouds: 0.62,
    },
    palette: { dirt: '#9a9184', rock: '#6f6e6c', sand: '#b8ad96' },
    snow: '#eef2f6',
    grassColor: ['#7d7152', '#c8b98a'],
    grassHeight: 0.75, grassDensity: 0.3,
    bareBroadleaf: true,    // 広葉樹は葉が落ちる
    snowOnTrees: 0.85,
    noUndergrowth: true,    // 低木・シダは雪の下
    frozenPond: true,
    snowfall: true,
    breath: true,           // 馬の吐く息が白い
    ambience: { winter: true },
  },
};

export const SEASON_ORDER = ['spring', 'summer', 'winter'];

// ステージ定義に季節を重ねた新しい定義を作る
export function seasonalStage(stage, seasonId) {
  const S = SEASONS[seasonId] || SEASONS.spring;
  if (S.id === 'spring') return { ...stage, season: SEASONS.spring };
  const sky = { ...stage.sky };
  const o = S.sky || {};
  for (const k of ['top', 'horizon', 'sun', 'sunIntensity', 'sunElev', 'hemiSky', 'hemiGround', 'hemiIntensity', 'fog', 'fogNear', 'clouds']) if (o[k] !== undefined) sky[k] = o[k];
  if (o.sunIntensityAdd) sky.sunIntensity += o.sunIntensityAdd;
  if (o.sunElevAdd) sky.sunElev = Math.min(70, sky.sunElev + o.sunElevAdd);
  if (o.fogFarMul) sky.fogFar = Math.round(sky.fogFar * o.fogFarMul);
  // 海岸の冬は少し暗い海と空
  if (S.id === 'winter' && stage.id === 'coast') { sky.horizon = '#dbe4ea'; sky.top = '#6f90ba'; }
  const palette = { ...stage.palette, ...(S.palette || {}) };
  return { ...stage, sky, palette, grassColor: S.grassColor || stage.grassColor, season: S };
}
