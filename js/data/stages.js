// ============================================================
//  ステージ定義
//  terrain.recipe : js/world/heightfields.js の地形レシピ名
//  sky            : 空・光・霧
//  palette        : 地面の色
//  spawns         : アイテム配置
//     rule = 'treeRoot' | 'rock' | 'pathside' | 'waterEdge' | 'shallows' | 'beach'
//            | 'shoreline' | 'meadow' | 'flowerField' | 'near' | 'fixed'
//     at   = ランドマーク名（heightfields.js の landmarks）、pos = [x, z] でも可
//     count= 1回の入場で出現する数（宝物・金色のりんごは常に1）
//  ステージを追加するときは、ここに定義を1つ足し、必要なら地形レシピを追加する
// ============================================================

export const STAGES = [
  {
    id: 'forest', index: '01', name: '森林', nameEn: 'FOREST',
    desc: '木漏れ日の射す山道。古木と小さな池が、静かに旅人を待っている。',
    seed: 1203,
    terrain: { recipe: 'forest' },
    sky: {
      top: '#4f84c4', horizon: '#cfe1e6', sunElev: 52, sunAzim: 140, sun: '#fff0d4', sunIntensity: 2.5,
      hemiSky: '#c8dcff', hemiGround: '#46512f', hemiIntensity: 1.05, fog: '#b7cbc4', fogNear: 18, fogFar: 210, clouds: 0.42,
    },
    palette: { grassA: '#5d7a35', grassB: '#7d9440', floor: '#6b5a3a', floor2: '#4f5a2c', dirt: '#8a7250', rock: '#7d7b72', sand: '#b8a57d' },
    grassColor: ['#4f6e2a', '#9fb257'],
    ambience: 'forest',
    seasonSpawns: {
      summer: [{ item: 's_cicada_shell', rule: 'treeRoot', count: 5 }, { item: 's_yamayuri', rule: 'pathside', count: 3 }, { item: 's_beetle', rule: 'treeRoot', count: 2, treeType: 'broadleaf' }],
      winter: [{ item: 'w_winter_bud', rule: 'treeRoot', count: 5, treeType: 'broadleaf' }, { item: 'w_mistletoe', rule: 'treeRoot', count: 3 }, { item: 'w_snowflake', rule: 'near', at: 'viewpoint', radius: 30, count: 2 }],
    },
    spawns: [
      { item: 'apple', rule: 'treeRoot', count: 7, treeType: 'broadleaf' },
      { item: 'pinecone', rule: 'treeRoot', count: 6, treeType: 'conifer' },
      { item: 'momiji', rule: 'pathside', count: 6 },
      { item: 'young_leaf', rule: 'pathside', count: 5 },
      { item: 'chestnut', rule: 'treeRoot', count: 4, treeType: 'broadleaf' },
      { item: 'fern', rule: 'rock', count: 3 },
      { item: 'blueberry', rule: 'near', at: 'ravine', radius: 18, count: 2 },
      { item: 'mushroom', rule: 'treeRoot', count: 2 },
      { item: 'golden_apple', rule: 'fixed', at: 'oldStump' },
      { item: 'golden_apple', rule: 'fixed', pos: [122, 58] },
      { item: 't_old_coin', rule: 'fixed', at: 'mossyRock', offset: [1.6, 1.2] },
      { item: 't_silver_ring', rule: 'fixed', at: 'pond', offset: [13.5, -4] },
      { item: 't_amber', rule: 'fixed', at: 'viewpoint', offset: [-5, 3] },
      { item: 't_emerald', rule: 'fixed', at: 'ravine', offset: [-2, 1] },
      { item: 't_forest_crown', rule: 'fixed', at: 'bigTree', offset: [1.5, 1.5] },
    ],
    props: [{ type: 'boulder', at: 'mossyRock', s: 3.2 }, { type: 'stump', at: 'oldStump' }],
  },
  {
    id: 'stream', index: '02', name: '渓流', nameEn: 'STREAM',
    desc: '澄んだ流れと小さな滝。川沿いの道を遡り、浅瀬を渡って谷を巡る。',
    seed: 2207,
    terrain: { recipe: 'stream' },
    sky: {
      top: '#4a86cf', horizon: '#d3e4ea', sunElev: 60, sunAzim: 200, sun: '#fff6e6', sunIntensity: 2.6,
      hemiSky: '#cfe2ff', hemiGround: '#4a5233', hemiIntensity: 1.0, fog: '#c2d5da', fogNear: 20, fogFar: 230, clouds: 0.35,
    },
    palette: { grassA: '#557a34', grassB: '#78953f', floor: '#5f6a34', floor2: '#4c5a2e', dirt: '#86735a', rock: '#858479', sand: '#a59d88' },
    grassColor: ['#4a6e2c', '#98b558'],
    ambience: 'stream',
    seasonSpawns: {
      summer: [{ item: 's_tsuyukusa', rule: 'waterEdge', count: 5 }, { item: 's_river_crab', rule: 'rock', count: 3 }, { item: 's_kingfisher', rule: 'waterEdge', count: 2 }],
      winter: [{ item: 'w_frost_leaf', rule: 'waterEdge', count: 5 }, { item: 'w_ice_piece', rule: 'waterEdge', count: 3 }, { item: 'w_icicle', rule: 'near', at: 'waterfall', radius: 18, count: 2 }, { item: 'hay', rule: 'pathside', count: 4 }],
    },
    spawns: [
      { item: 'young_grass', rule: 'waterEdge', count: 7 },
      { item: 'apple', rule: 'treeRoot', count: 3, treeType: 'broadleaf' },
      { item: 'round_pebble', rule: 'waterEdge', count: 6 },
      { item: 'stream_leaf', rule: 'waterEdge', count: 5 },
      { item: 'water_weed', rule: 'shallows', count: 4 },
      { item: 'iris', rule: 'waterEdge', count: 4 },
      { item: 'river_shell', rule: 'rock', count: 3 },
      { item: 'water_lily', rule: 'near', at: 'upperPool', radius: 22, count: 2, water: true },
      { item: 'crystal', rule: 'near', at: 'waterfall', radius: 20, count: 2 },
      { item: 'golden_apple', rule: 'fixed', at: 'eastRidge' },
      { item: 'golden_apple', rule: 'fixed', at: 'westGlade', offset: [-6, 4] },
      { item: 't_gold_dust', rule: 'fixed', at: 'ford', offset: [-9, 3] },
      { item: 't_silver_bell', rule: 'fixed', at: 'boulders' },
      { item: 't_ancient_silver', rule: 'fixed', at: 'upperPool', offset: [-9, 2] },
      { item: 't_sapphire', rule: 'fixed', at: 'viewpoint', offset: [1.5, -2] },
      { item: 't_crystal_pin', rule: 'fixed', at: 'westGlade', offset: [4, -3] },
      { item: 't_moonstone_ring', rule: 'fixed', at: 'fallLedge' },
    ],
    props: [{ type: 'boulder', at: 'boulders', s: 2.8 }, { type: 'boulder', at: 'boulders', offset: [4, 3], s: 2.0 }, { type: 'boulder', at: 'boulders', offset: [-3, 5], s: 1.6 }],
  },
  {
    id: 'coast', index: '03', name: '海岸', nameEn: 'COAST',
    desc: '白い砂浜と青い海。岬の灯台をめざし、潮だまりや砂丘を巡る。',
    seed: 3301,
    terrain: { recipe: 'coast' },
    sky: {
      top: '#3b7ccf', horizon: '#d6e9f2', sunElev: 42, sunAzim: 235, sun: '#fff3dc', sunIntensity: 2.7,
      hemiSky: '#cfe6ff', hemiGround: '#6b6448', hemiIntensity: 1.05, fog: '#cde2ea', fogNear: 30, fogFar: 330, clouds: 0.3,
    },
    palette: { grassA: '#6e8a3e', grassB: '#93a556', floor: '#7a6e48', floor2: '#5c6a35', dirt: '#a08a62', rock: '#7c776d', sand: '#e2d3ac' },
    grassColor: ['#6a8638', '#b4c070'],
    ambience: 'coast',
    seasonSpawns: {
      summer: [{ item: 's_hamahirugao', rule: 'beach', count: 5 }, { item: 's_sakuragai', rule: 'shoreline', count: 3 }, { item: 's_starfish', rule: 'near', at: 'tidepool', radius: 10, count: 2 }],
      winter: [{ item: 'w_hamanasu', rule: 'beach', count: 5 }, { item: 'w_gull_feather', rule: 'shoreline', count: 3 }, { item: 'w_suisen', rule: 'near', at: 'lighthouse', radius: 26, count: 2 }],
    },
    spawns: [
      { item: 'white_pebble', rule: 'beach', count: 7 },
      { item: 'shell_piece', rule: 'beach', count: 6 },
      { item: 'seaweed', rule: 'shoreline', count: 5 },
      { item: 'clam', rule: 'shoreline', count: 4 },
      { item: 'driftwood', rule: 'beach', count: 3 },
      { item: 'conch', rule: 'beach', count: 3 },
      { item: 'sea_glass', rule: 'shoreline', count: 2 },
      { item: 'coconut', rule: 'treeRoot', count: 2, treeType: 'palm' },
      { item: 'apple', rule: 'near', at: 'picnic', radius: 10, count: 3 },
      { item: 'carrot', rule: 'near', at: 'picnic', radius: 10, count: 2 },
      { item: 'hay', rule: 'pathside', count: 3 },
      { item: 'golden_apple', rule: 'fixed', at: 'pineGrove' },
      { item: 'golden_apple', rule: 'fixed', at: 'northRocks', offset: [-14, 6] },
      { item: 't_coral_necklace', rule: 'fixed', at: 'cove' },
      { item: 't_pirate_coin', rule: 'fixed', at: 'driftBeach' },
      { item: 't_pearl', rule: 'fixed', at: 'tidepool', offset: [-3, 1] },
      { item: 't_compass', rule: 'fixed', at: 'lighthouse', offset: [4, 4] },
      { item: 't_aquamarine', rule: 'fixed', at: 'dune' },
      { item: 't_black_pearl', rule: 'fixed', at: 'northRocks', offset: [3, 3] },
    ],
    props: [{ type: 'driftlog', at: 'driftBeach', offset: [2, -2] }],
  },
  {
    id: 'grassland', index: '04', name: '草原', nameEn: 'MEADOW',
    desc: '風が渡る広大な丘陵。花畑を抜け、一本木の丘まで思いきり駆けよう。',
    seed: 4409,
    terrain: { recipe: 'grassland' },
    sky: {
      top: '#5584c4', horizon: '#efdcb8', sunElev: 22, sunAzim: 250, sun: '#ffd9a0', sunIntensity: 2.6,
      hemiSky: '#c6d8f5', hemiGround: '#5d5a35', hemiIntensity: 0.95, fog: '#dccdb0', fogNear: 30, fogFar: 320, clouds: 0.38,
    },
    palette: { grassA: '#6c8a36', grassB: '#9aa94a', floor: '#7a7a3c', floor2: '#5d7232', dirt: '#957a52', rock: '#8a857a', sand: '#c2ad84' },
    grassColor: ['#5c7c2c', '#c2c266'],
    ambience: 'grassland',
    seasonSpawns: {
      summer: [{ item: 's_watermelon', rule: 'near', at: 'field', radius: 14, count: 3 }, { item: 's_hozuki', rule: 'meadow', count: 3 }, { item: 's_wheat', rule: 'near', at: 'eastKnoll', radius: 20, count: 2 }],
      winter: [{ item: 'w_nanten', rule: 'meadow', count: 5 }, { item: 'w_holly', rule: 'treeRoot', count: 3 }, { item: 'w_fukinoto', rule: 'near', at: 'pondHollow', radius: 18, count: 2 }],
    },
    spawns: [
      { item: 'clover', rule: 'meadow', count: 7 },
      { item: 'dandelion', rule: 'meadow', count: 6 },
      { item: 'hay', rule: 'pathside', count: 6 },
      { item: 'wild_flower', rule: 'flowerField', count: 6 },
      { item: 'carrot', rule: 'near', at: 'field', radius: 12, count: 4 },
      { item: 'herb', rule: 'meadow', count: 4 },
      { item: 'wild_strawberry', rule: 'treeRoot', count: 3 },
      { item: 'sunflower', rule: 'near', at: 'sunflowerHill', radius: 14, count: 2 },
      { item: 'golden_apple', rule: 'fixed', at: 'copse', offset: [4, 2] },
      { item: 'golden_apple', rule: 'fixed', at: 'eastKnoll', offset: [-3, 4] },
      { item: 't_horseshoe', rule: 'fixed', at: 'barn', offset: [-6, -9] },
      { item: 't_topaz_brooch', rule: 'fixed', at: 'pondHollow' },
      { item: 't_ruby', rule: 'fixed', at: 'flowerField', offset: [6, -4] },
      { item: 't_pocket_watch', rule: 'fixed', at: 'eastKnoll', offset: [4, -3] },
      { item: 't_wind_lyre', rule: 'fixed', at: 'hilltop', offset: [3, -1] },
    ],
    props: [],
  },
];

export const STAGE_MAP = Object.fromEntries(STAGES.map((s) => [s.id, s]));

// タイトル画面の背景に使う設定（草原の夕景）
export const TITLE_SCENE = {
  stage: 'grassland',
  sky: { sunElev: 9, sunAzim: 255, sun: '#ffc68a', sunIntensity: 2.4, horizon: '#f2c29a', top: '#5a7fb8', fog: '#e2c4a4', fogNear: 40, fogFar: 300 },
};
