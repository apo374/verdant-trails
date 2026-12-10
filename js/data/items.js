// ============================================================
//  アイテム定義（全アイテムを共通のデータ構造で管理）
//  category: 'recovery' | 'nature' | 'treasure' | 'special'
//  stage   : 図鑑上の所属ステージ（宝物は「隠されているステージ」）
//  effect  : { stamina: 回復量 } / { maxStamina: true }
//  model   : 3Dモデル生成パラメータ（js/world/itemModels.js が解釈）
//  回復アイテムは自然図鑑にも登録される（nature: true）
// ============================================================

export const ITEM_DEFS = [
  // ---------------- 森林 ----------------
  { id: 'apple', name: 'りんご', category: 'recovery', nature: true, stage: 'forest', rarity: 'COMMON',
    effect: { stamina: 30 }, model: { type: 'apple', color: '#b8231f' },
    desc: '野生のりんごの木から落ちた実。甘酸っぱい香りに、愛馬の耳がぴんと立つ。' },
  { id: 'pinecone', name: '松ぼっくり', category: 'nature', stage: 'forest', rarity: 'COMMON',
    model: { type: 'pinecone' }, desc: 'かさが大きく開いた松ぼっくり。晴れた日ほどよく開く。' },
  { id: 'momiji', noSeason: ['winter'], name: '紅葉', category: 'nature', stage: 'forest', rarity: 'COMMON',
    model: { type: 'leaf', shape: 'maple', color: '#c9431f' }, desc: '木漏れ日を透かすと、葉脈まで赤く輝く一枚。' },
  { id: 'young_leaf', noSeason: ['winter'], name: '若葉', category: 'nature', stage: 'forest', rarity: 'COMMON',
    model: { type: 'leaf', shape: 'oval', color: '#8cc152' }, desc: '芽吹いたばかりの柔らかな葉。森の季節の始まりを告げる。' },
  { id: 'chestnut', name: '栗', category: 'nature', stage: 'forest', rarity: 'UNCOMMON',
    model: { type: 'nut' }, desc: 'いがから顔を出した艶やかな栗。木の根元でよく見つかる。' },
  { id: 'fern', noSeason: ['winter'], name: 'シダ', category: 'nature', stage: 'forest', rarity: 'UNCOMMON',
    model: { type: 'fern' }, desc: '湿った岩陰に広がる古い植物。恐竜の時代から姿を変えていない。' },
  { id: 'blueberry', noSeason: ['winter'], name: 'ブルーベリー', category: 'nature', stage: 'forest', rarity: 'RARE',
    model: { type: 'berries', color: '#3b4a8c' }, desc: '日当たりのよい斜面にだけ実る、小さな青い宝石。' },
  { id: 'mushroom', noSeason: ['winter'], name: 'タマゴタケ', category: 'nature', stage: 'forest', rarity: 'RARE',
    model: { type: 'mushroom', cap: '#d8401d' }, desc: '白いつぼから顔を出す朱色のきのこ。見つけた日は良いことがあるという。' },

  // ---------------- 渓流 ----------------
  { id: 'round_pebble', name: '丸い小石', category: 'nature', stage: 'stream', rarity: 'COMMON',
    model: { type: 'pebble', color: '#8d8a80' }, desc: '長い時間をかけて流れに磨かれた、手のひらになじむ石。' },
  { id: 'young_grass', noSeason: ['winter'], name: '若草', category: 'recovery', nature: true, stage: 'stream', rarity: 'COMMON',
    effect: { stamina: 15 }, model: { type: 'tuft', color: '#7dbb48' }, desc: '川辺に萌える柔らかな草。馬の大好物のひとつ。' },
  { id: 'stream_leaf', name: '沢の落ち葉', category: 'nature', stage: 'stream', rarity: 'COMMON',
    model: { type: 'leaf', shape: 'oval', color: '#c69b3a' }, desc: '流れに乗って旅をしてきた一枚。どこの木から来たのだろう。' },
  { id: 'water_weed', name: '水草', category: 'nature', stage: 'stream', rarity: 'UNCOMMON',
    model: { type: 'weed', color: '#3f7f4a' }, desc: '清流にしか育たない水草。ゆらゆらと流れに身を任せている。' },
  { id: 'iris', noSeason: ['winter'], name: 'カキツバタ', category: 'nature', stage: 'stream', rarity: 'UNCOMMON',
    model: { type: 'flower', petal: '#5a4fb8', center: '#f2d35b', petals: 3, size: 0.13, stem: 0.35 }, desc: '水辺に凛と咲く紫の花。初夏の渓流を彩る。' },
  { id: 'river_shell', name: '淡水貝', category: 'nature', stage: 'stream', rarity: 'UNCOMMON',
    model: { type: 'shell_spiral', color: '#4d4434' }, desc: '岩に張りつく小さな巻き貝。水がきれいな証。' },
  { id: 'water_lily', noSeason: ['winter'], name: 'スイレン', category: 'nature', stage: 'stream', rarity: 'RARE',
    model: { type: 'lily' }, desc: '淀みにひっそり浮かぶ白い花。朝に開き、夕方には閉じる。' },
  { id: 'crystal', name: '水晶', category: 'nature', stage: 'stream', rarity: 'RARE',
    model: { type: 'crystal', color: '#e6f2ff' }, desc: '滝の近くの岩の割れ目で見つかる透明な結晶。' },

  // ---------------- 海岸 ----------------
  { id: 'white_pebble', name: '白い小石', category: 'nature', stage: 'coast', rarity: 'COMMON',
    model: { type: 'pebble', color: '#e8e4da' }, desc: '波に洗われて真っ白になった小石。陽にかざすとほんのり透ける。' },
  { id: 'shell_piece', name: '貝殻のかけら', category: 'nature', stage: 'coast', rarity: 'COMMON',
    model: { type: 'shell_frag', color: '#f0d9c8' }, desc: '虹色の内側をのぞかせる貝のかけら。' },
  { id: 'seaweed', name: '海藻', category: 'nature', stage: 'coast', rarity: 'COMMON',
    model: { type: 'weed', color: '#5a5a26' }, desc: '波打ち際に打ち上げられた海藻。潮の香りがする。' },
  { id: 'clam', name: '二枚貝', category: 'nature', stage: 'coast', rarity: 'UNCOMMON',
    model: { type: 'shell_clam', color: '#d8b89a' }, desc: '放射状の模様が美しい二枚貝。ぴったり合う片割れは世界にひとつ。' },
  { id: 'driftwood', name: '流木', category: 'nature', stage: 'coast', rarity: 'UNCOMMON',
    model: { type: 'driftwood' }, desc: '遠い海を旅してきた木。銀色に風化した肌がなめらか。' },
  { id: 'conch', name: '巻き貝', category: 'nature', stage: 'coast', rarity: 'UNCOMMON',
    model: { type: 'shell_spiral', color: '#e9c9a6', big: true }, desc: '耳に当てると、遠い波の音が聞こえるという。' },
  { id: 'sea_glass', name: 'シーグラス', category: 'nature', stage: 'coast', rarity: 'RARE',
    model: { type: 'seaglass', color: '#7fc8b6' }, desc: '角が取れて曇りガラスになった、海からの贈りもの。' },
  { id: 'coconut', name: 'ヤシの実', category: 'nature', stage: 'coast', rarity: 'RARE',
    model: { type: 'coconut' }, desc: '南の島から黒潮に乗って流れ着いた実。' },

  // ---------------- 草原 ----------------
  { id: 'clover', noSeason: ['winter'], name: 'クローバー', category: 'nature', stage: 'grassland', rarity: 'COMMON',
    model: { type: 'clover' }, desc: '一面に広がるシロツメクサの葉。四つ葉を探したくなる。' },
  { id: 'dandelion', noSeason: ['winter'], name: 'タンポポ', category: 'nature', stage: 'grassland', rarity: 'COMMON',
    model: { type: 'flower', petal: '#f3c623', center: '#e0a414', petals: 22, size: 0.08, stem: 0.22 }, desc: '風に揺れる黄色い花。綿毛になったら遠くへ旅立つ。' },
  { id: 'hay', name: '牧草', category: 'recovery', nature: true, stage: 'grassland', rarity: 'COMMON',
    effect: { stamina: 15 }, model: { type: 'hay' }, desc: 'お日さまの匂いがする干し草。馬にとってのごちそう。' },
  { id: 'wild_flower', noSeason: ['winter'], name: '野の花', category: 'nature', stage: 'grassland', rarity: 'COMMON',
    model: { type: 'flower', petal: '#e8a6c8', center: '#f7e27a', petals: 5, size: 0.07, stem: 0.25 }, desc: '名前も知らない小さな花。それでも確かにここに咲いている。' },
  { id: 'carrot', name: 'にんじん', category: 'recovery', nature: true, stage: 'grassland', rarity: 'UNCOMMON',
    effect: { stamina: 50 }, model: { type: 'carrot' }, desc: '農家の畑の端に残されていた立派なにんじん。愛馬の目が輝く。' },
  { id: 'herb', noSeason: ['winter'], name: 'ハーブ', category: 'nature', stage: 'grassland', rarity: 'UNCOMMON',
    model: { type: 'tuft', color: '#6f9a5a', herb: true }, desc: '踏むとすっと爽やかな香りが立つ野生のハーブ。' },
  { id: 'wild_strawberry', noSeason: ['winter'], name: '野いちご', category: 'nature', stage: 'grassland', rarity: 'UNCOMMON',
    model: { type: 'berries', color: '#d42a3a', strawberry: true }, desc: '草陰に隠れた赤い実。小鳥と取り合いになる。' },
  { id: 'sunflower', noSeason: ['winter'], name: 'ひまわり', category: 'nature', stage: 'grassland', rarity: 'RARE',
    model: { type: 'flower', petal: '#f2b705', center: '#5a3a14', petals: 18, size: 0.22, stem: 0.6 }, desc: '丘の上でただ一輪、太陽を見つめて咲く大輪の花。' },

  // ---------------- 季節限定（夏） ----------------
  { id: 's_cicada_shell', name: 'セミの抜け殻', category: 'nature', stage: 'forest', season: 'summer', rarity: 'COMMON',
    model: { type: 'cicada' }, desc: '木の幹にしがみついたままの抜け殻。夏の朝、ここから一匹が飛び立った。' },
  { id: 's_yamayuri', name: 'ヤマユリ', category: 'nature', stage: 'forest', season: 'summer', rarity: 'UNCOMMON',
    model: { type: 'flower', petal: '#f8f4ea', center: '#e0a33a', petals: 6, size: 0.2, stem: 0.5 }, desc: '森の斜面に咲く大きな白い百合。甘い香りが遠くまで届く。' },
  { id: 's_beetle', name: 'カブトムシ', category: 'nature', stage: 'forest', season: 'summer', rarity: 'RARE',
    model: { type: 'beetle' }, desc: 'クヌギの樹液に集まる森の王様。そっと観察して、森へ返した。' },
  { id: 's_tsuyukusa', name: 'ツユクサ', category: 'nature', stage: 'stream', season: 'summer', rarity: 'COMMON',
    model: { type: 'flower', petal: '#3f6fe0', center: '#f2d35b', petals: 2, size: 0.09, stem: 0.2 }, desc: '朝露とともに開き、昼にはしぼむ青い花。' },
  { id: 's_river_crab', name: '沢ガニ', category: 'nature', stage: 'stream', season: 'summer', rarity: 'UNCOMMON',
    model: { type: 'crab', color: '#b5502e' }, desc: '石の下から顔を出した小さなカニ。きれいな水にしか棲まない。' },
  { id: 's_kingfisher', name: 'カワセミの羽', category: 'nature', stage: 'stream', season: 'summer', rarity: 'RARE',
    model: { type: 'feather', color: '#1c8fc4' }, desc: '「渓流の宝石」と呼ばれる鳥が落とした、青く輝く羽。' },
  { id: 's_hamahirugao', name: 'ハマヒルガオ', category: 'nature', stage: 'coast', season: 'summer', rarity: 'COMMON',
    model: { type: 'flower', petal: '#f2a6c4', center: '#fff3c4', petals: 5, size: 0.11, stem: 0.08 }, desc: '砂浜を這うように咲く淡い桃色の花。' },
  { id: 's_sakuragai', name: '桜貝', category: 'nature', stage: 'coast', season: 'summer', rarity: 'UNCOMMON',
    model: { type: 'shell_clam', color: '#f6b8c6' }, desc: '花びらのように薄く透ける、桃色の小さな貝。' },
  { id: 's_starfish', name: 'ヒトデ', category: 'nature', stage: 'coast', season: 'summer', rarity: 'RARE',
    model: { type: 'starfish', color: '#e07a3a' }, desc: '潮だまりに取り残された星。満ち潮を待っている。' },
  { id: 's_watermelon', name: 'スイカ', category: 'recovery', nature: true, stage: 'grassland', season: 'summer', rarity: 'COMMON',
    effect: { stamina: 40 }, model: { type: 'watermelon' }, desc: '畑のそばで冷やされていた一切れ。愛馬もしゃくしゃくと夢中で食べる。' },
  { id: 's_hozuki', name: 'ホオズキ', category: 'nature', stage: 'grassland', season: 'summer', rarity: 'UNCOMMON',
    model: { type: 'lantern', color: '#e86a24' }, desc: '小さな提灯のような実。お盆の頃に色づく。' },
  { id: 's_wheat', name: '麦の穂', category: 'nature', stage: 'grassland', season: 'summer', rarity: 'RARE',
    model: { type: 'wheat' }, desc: '金色に実った麦の穂。風が吹くたび、丘一面が波打つ。' },

  // ---------------- 季節限定（冬） ----------------
  { id: 'w_winter_bud', name: '冬芽', category: 'nature', stage: 'forest', season: 'winter', rarity: 'COMMON',
    model: { type: 'bud', color: '#8a5a3a' }, desc: '固い鱗に包まれて春を待つ芽。小さな命が眠っている。' },
  { id: 'w_mistletoe', name: 'ヤドリギ', category: 'nature', stage: 'forest', season: 'winter', rarity: 'UNCOMMON',
    model: { type: 'berries', color: '#f3ecd0' }, desc: '葉を落とした木の上で、冬でも緑を保つ不思議な植物。' },
  { id: 'w_snowflake', name: '雪の結晶', category: 'nature', stage: 'forest', season: 'winter', rarity: 'RARE',
    model: { type: 'snowflake' }, desc: '手袋の上に落ちた六花。溶ける前に、そっと図鑑に写した。' },
  { id: 'w_frost_leaf', name: '霜の葉', category: 'nature', stage: 'stream', season: 'winter', rarity: 'COMMON',
    model: { type: 'leaf', shape: 'oval', color: '#c9d6d2' }, desc: '縁まで白く霜をまとった落ち葉。朝日でゆっくり溶けていく。' },
  { id: 'w_ice_piece', name: '氷のかけら', category: 'nature', stage: 'stream', season: 'winter', rarity: 'UNCOMMON',
    model: { type: 'crystal', color: '#dff2ff' }, desc: '川べりに張った薄氷のかけら。光を通して虹色に光る。' },
  { id: 'w_icicle', name: 'つらら', category: 'nature', stage: 'stream', season: 'winter', rarity: 'RARE',
    model: { type: 'icicle' }, desc: '滝のしぶきが凍ってできた、長く透き通ったつらら。' },
  { id: 'w_hamanasu', name: 'ハマナスの実', category: 'nature', stage: 'coast', season: 'winter', rarity: 'COMMON',
    model: { type: 'berries', color: '#d8342a' }, desc: '浜辺の茂みに残る、まるく赤い実。' },
  { id: 'w_gull_feather', name: 'カモメの羽', category: 'nature', stage: 'coast', season: 'winter', rarity: 'UNCOMMON',
    model: { type: 'feather', color: '#e8ecef' }, desc: '冬の海風に乗って舞い降りた白い羽。' },
  { id: 'w_suisen', name: 'スイセン', category: 'nature', stage: 'coast', season: 'winter', rarity: 'RARE',
    model: { type: 'flower', petal: '#f8f6ee', center: '#f2c230', petals: 6, size: 0.1, stem: 0.32 }, desc: '寒い海辺の斜面に咲く、凛とした香りの花。' },
  { id: 'w_nanten', name: 'ナンテンの実', category: 'nature', stage: 'grassland', season: 'winter', rarity: 'COMMON',
    model: { type: 'berries', color: '#c8202a' }, desc: '雪の白に映える真っ赤な実。「難を転ずる」縁起物。' },
  { id: 'w_holly', name: 'ヒイラギ', category: 'nature', stage: 'grassland', season: 'winter', rarity: 'UNCOMMON',
    model: { type: 'holly' }, desc: 'とげのある葉と赤い実。冬の森の小さなお守り。' },
  { id: 'w_fukinoto', name: 'フキノトウ', category: 'nature', stage: 'grassland', season: 'winter', rarity: 'RARE',
    model: { type: 'bud', color: '#8fb04a', round: true }, desc: '雪を押しのけて顔を出した、春いちばんの便り。' },

  // ---------------- 特別 ----------------
  { id: 'golden_apple', name: '金色のりんご', category: 'special', stage: 'any', rarity: 'LEGENDARY',
    effect: { maxStamina: true }, model: { type: 'apple', color: '#e2b13c', gold: true },
    desc: '伝説の果実。食べた馬はより遠くまで駆けられるようになるという。' },

  // ---------------- 宝物（全22種） ----------------
  // 森林 5
  { id: 't_old_coin', name: '古びた金貨', category: 'treasure', stage: 'forest', rarity: 'UNCOMMON',
    model: { type: 'coin', color: '#d4a63a' }, desc: '見知らぬ王の横顔が刻まれた金貨。木の根に抱かれて眠っていた。' },
  { id: 't_silver_ring', name: '銀の指輪', category: 'treasure', stage: 'forest', rarity: 'UNCOMMON',
    model: { type: 'ring', metal: '#d8dce0', gem: '#9fd3ff' }, desc: '内側に小さな文字が彫られた指輪。誰かの約束の証。' },
  { id: 't_amber', name: '琥珀のペンダント', category: 'treasure', stage: 'forest', rarity: 'RARE',
    model: { type: 'pendant', metal: '#c99a3e', gem: '#e08a1e' }, desc: '太古の樹液が固まった琥珀。中に小さな羽が閉じこめられている。' },
  { id: 't_emerald', name: 'エメラルド', category: 'treasure', stage: 'forest', rarity: 'RARE',
    model: { type: 'gem', color: '#1fae6a', cut: 'emerald' }, desc: '森の緑をそのまま結晶にしたような深い輝き。' },
  { id: 't_forest_crown', name: '森の王冠', category: 'treasure', stage: 'forest', rarity: 'LEGENDARY',
    model: { type: 'crown', metal: '#d9b24a', gem: '#2bb673' }, desc: '森の奥深く、苔むした古木のうろに隠されていた王冠。' },
  // 渓流 6
  { id: 't_gold_dust', name: '砂金の小瓶', category: 'treasure', stage: 'stream', rarity: 'UNCOMMON',
    model: { type: 'vial', color: '#e8c24a' }, desc: '昔の砂金採りが置き忘れた小瓶。川底の光が詰まっている。' },
  { id: 't_silver_bell', name: '銀の鈴', category: 'treasure', stage: 'stream', rarity: 'UNCOMMON',
    model: { type: 'bell', metal: '#d4d8dc' }, desc: '振ると澄んだ音色が谷に響く。馬具の飾りだったらしい。' },
  { id: 't_ancient_silver', name: '古代の銀貨', category: 'treasure', stage: 'stream', rarity: 'UNCOMMON',
    model: { type: 'coin', color: '#c9ccd0' }, desc: '縁がすり減った銀貨。水の流れが何百年も磨いてきた。' },
  { id: 't_sapphire', name: 'サファイア', category: 'treasure', stage: 'stream', rarity: 'RARE',
    model: { type: 'gem', color: '#2453c9', cut: 'round' }, desc: '淵の青を閉じこめたような宝石。' },
  { id: 't_crystal_pin', name: '水晶の髪飾り', category: 'treasure', stage: 'stream', rarity: 'RARE',
    model: { type: 'hairpin', metal: '#e3e6ea', gem: '#e8f6ff' }, desc: '滝のしぶきのようにきらめく髪飾り。' },
  { id: 't_moonstone_ring', name: '月長石の指輪', category: 'treasure', stage: 'stream', rarity: 'LEGENDARY',
    model: { type: 'ring', metal: '#e6e9ee', gem: '#dfe8ff', big: true }, desc: '月の光を宿すと伝わる石。滝の裏の岩棚で静かに輝いていた。' },
  // 海岸 6
  { id: 't_coral_necklace', name: '珊瑚の首飾り', category: 'treasure', stage: 'coast', rarity: 'UNCOMMON',
    model: { type: 'necklace', color: '#e0645a' }, desc: '赤い珊瑚を連ねた首飾り。南の海の匂いがする。' },
  { id: 't_pirate_coin', name: '海賊の金貨', category: 'treasure', stage: 'coast', rarity: 'UNCOMMON',
    model: { type: 'coin', color: '#e0b040', skull: true }, desc: '髑髏の刻印がある金貨。沈没船から流れ着いたのだろうか。' },
  { id: 't_pearl', name: '真珠', category: 'treasure', stage: 'coast', rarity: 'RARE',
    model: { type: 'pearl', color: '#f4efe6' }, desc: '貝が長い年月をかけて育てた、やわらかな光の粒。' },
  { id: 't_compass', name: '船の羅針盤', category: 'treasure', stage: 'coast', rarity: 'RARE',
    model: { type: 'compass', metal: '#b8893a' }, desc: '針はいまも北を指し続けている。持ち主はどこへ向かったのか。' },
  { id: 't_aquamarine', name: 'アクアマリン', category: 'treasure', stage: 'coast', rarity: 'RARE',
    model: { type: 'gem', color: '#6fd3df', cut: 'emerald' }, desc: '浅瀬の水の色をした宝石。船乗りのお守りとされた。' },
  { id: 't_black_pearl', name: '人魚の涙', category: 'treasure', stage: 'coast', rarity: 'LEGENDARY',
    model: { type: 'pearl', color: '#2d2f3a', big: true }, desc: '岬の潮だまりで見つかった黒真珠。人魚が流した涙だという伝説がある。' },
  // 草原 5
  { id: 't_horseshoe', name: '蹄鉄のお守り', category: 'treasure', stage: 'grassland', rarity: 'UNCOMMON',
    model: { type: 'horseshoe', metal: '#a8acb0' }, desc: '幸運を呼ぶ古い蹄鉄。昔この草原を駆けた馬のものかもしれない。' },
  { id: 't_topaz_brooch', name: 'トパーズのブローチ', category: 'treasure', stage: 'grassland', rarity: 'UNCOMMON',
    model: { type: 'brooch', metal: '#d4a640', gem: '#f0a830' }, desc: '夕陽色の石をあしらったブローチ。' },
  { id: 't_ruby', name: 'ルビー', category: 'treasure', stage: 'grassland', rarity: 'RARE',
    model: { type: 'gem', color: '#c8102e', cut: 'round' }, desc: '花畑の中で、ひときわ赤く燃えていた石。' },
  { id: 't_pocket_watch', name: '黄金の懐中時計', category: 'treasure', stage: 'grassland', rarity: 'RARE',
    model: { type: 'watch', metal: '#d8b04a' }, desc: '止まったままの時計。蓋の裏に馬の絵が彫られている。' },
  { id: 't_wind_lyre', name: '風の竪琴', category: 'treasure', stage: 'grassland', rarity: 'LEGENDARY',
    model: { type: 'lyre', metal: '#e0bc55' }, desc: '丘を渡る風が弦を鳴らすという黄金の竪琴。' },
];

export const ITEM_MAP = Object.fromEntries(ITEM_DEFS.map((d) => [d.id, d]));

export const TREASURES = ITEM_DEFS.filter((d) => d.category === 'treasure');

// 自然図鑑に載るアイテム（回復アイテムのうち nature:true のもの・季節限定を含む）
// season を指定すると、その季節の欄だけ（null は通年のもの）
export function natureItemsOf(stageId, season) {
  return ITEM_DEFS.filter((d) => d.stage === stageId && (d.category === 'nature' || d.nature) && (season === undefined || (d.season || null) === season));
}
