# Verdant Trails（仮タイトル）— 3D ホーストレッキングゲーム

スマートフォンのブラウザで遊ぶ、一人称視点の乗馬×自然探索×コレクションゲーム。
戦闘・制限時間・ゲームオーバーはなく、自分のペースで4つの自然の中を愛馬と散策できる。

## 起動方法

ビルドは不要。`game/` フォルダを静的ファイルとして配信するだけで動く（ES Modules を使うため、`index.html` をダブルクリックで直接開く方法では動かない）。

```bash
# どちらか一方
./serve.sh                       # = cd game && python3 -m http.server 8080
npx serve game -l 8080           # Node.js の場合
```

ブラウザで `http://localhost:8080/` を開く。

### 必要なもの
- 依存ライブラリは `game/vendor/` に同梱済み（three.js r187、圧縮版）。ネット接続や `npm install` は不要。
- 開発時に three.js を差し替える場合のみ `npm install` を使う（`package.json` 参照）。

### URL パラメータ（開発用）
| パラメータ | 内容 |
|---|---|
| `?debug` | 画面下に FPS・描画コール数・三角形数を表示 |
| `?stage=forest` | タイトルを飛ばして指定ステージから開始（forest / stream / coast / grassland） |
| `?season=winter` | `?stage=` と組み合わせて季節を指定（spring / summer / winter） |
| `?quality=low` | グラフィック品質を一時的に指定（low / mid / high） |

## スマートフォンでの動作確認

1. PC とスマートフォンを同じ Wi-Fi につなぐ。
2. PC で `./serve.sh` を実行し、PC の IP アドレスを調べる（例：`192.168.1.20`）。
3. スマートフォンのブラウザで `http://192.168.1.20:8080/` を開く。
4. 横向きにして遊ぶ。最初に画面をタップすると音が鳴り始める。
   - iOS Safari は全画面 API に対応していないため、「共有 → ホーム画面に追加」すると全画面に近い状態で遊べる。

## 操作

| 操作 | スマートフォン | PC |
|---|---|---|
| 移動・方向転換 | 画面左のジョイスティック（軽く倒す＝常歩、大きく倒す＝速歩） | W / A / S / D（W＝常歩、Space＋W＝速歩） |
| 視点 | 画面右をスワイプ | マウスドラッグ |
| ダッシュ（駈歩） | 「駆ける」ボタン：タップで ON/OFF、長押し中だけ ON | Shift |
| 拾う | アイテムに近づくと出るボタン | E / Enter |
| メニュー | 右上 ☰ | Esc / M |

ダッシュが ON のままジョイスティックを離すと、愛馬はそのまま前へ駆け続ける（片手でも景色を眺めながら走れる）。

## プロジェクト構成

```
game/
  index.html
  css/style.css
  vendor/                 three.js（MIT）
  js/
    main.js               画面遷移・ゲームループ・各システムの統合
    config.js             ★ゲームバランス・品質設定（数値はここで一元管理）
    data/items.js         ★全アイテム定義（名前・分類・レア度・回復量・説明・モデル）
    data/stages.js        ★ステージ定義（空・色・アイテム配置ルール）
    core/save.js          セーブデータ（localStorage・バージョン付き・破損時も起動）
    core/audio.js         音響（Web Audio による合成）
    world/heightfields.js 地形レシピ（地形・道・水・ランドマーク）
    world/stageWorld.js   ステージ管理（読み込み・解放）
    world/terrain.js      地形メッシュ・高さ取得・地面テクスチャ
    world/environment.js  空・光・霧・遠景の山・光の粒
    world/water.js        池・川・滝・海
    world/vegetation.js   樹木・低木・岩（距離で精細/簡略を切替）・草・花
    world/props.js        灯台・納屋・柵・ベンチ・古木など
    world/itemModels.js   アイテムの3Dモデル（手続き生成）
    world/textures.js     テクスチャ（手続き生成）
    game/horse.js         一人称の馬モデルとアニメーション
    game/player.js        移動・歩様・衝突・視点・足音
    game/stamina.js       スタミナ
    game/items.js         アイテムの配置・取得
    game/collection.js    図鑑
    game/growth.js        馬の成長
    ui/input.js           タッチ・キーボード・マウス入力
    ui/ui.js              各画面・HUD・演出
    ui/icons.js           図鑑アイコンを3Dモデルから描画
```

## 設定値・アイテムの変更方法

- **タイトル名**：`js/config.js` の `GAME.title` / `GAME.subtitle`
- **速度・スタミナ消費・回復・成長条件・能力値の上限**：`js/config.js` の `GAITS` / `MOVE` / `STAMINA` / `GROWTH`
- **アイテムの追加・変更**：`js/data/items.js` に1行追加する（`model.type` は `js/world/itemModels.js` の関数名）。回復量は `effect.stamina`。
- **アイテムの配置**：`js/data/stages.js` の `spawns`。`rule` で配置ルール（木の根元・岩陰・道ばた・水辺など）、`count` で出現数、`fixed` + `at`（ランドマーク名）または `pos:[x,z]` で固定配置。
- **季節**：`js/data/seasons.js`（空・地面の色・草木・雪・音の設定）。季節限定アイテムは `items.js` の `season`、出現は `stages.js` の `seasonSpawns`。冬に出ないアイテムは `noSeason: ['winter']`。
- **ステージの追加**：`js/data/stages.js` に定義を足し、地形が必要なら `js/world/heightfields.js` にレシピ関数を追加して `RECIPES` に登録する。
- **画質**：`js/config.js` の `QUALITY`（解像度倍率・描画距離・草の数・木の密度）。

## セーブデータ

`localStorage` のキー `verdant-trails.save` に JSON で保存（`version` 付き）。将来の形式変更は `js/core/save.js` の `MIGRATIONS` に移行処理を追加する。読み込めないデータは `verdant-trails.save.corrupt` に退避して新規データで起動する。設定画面から確認ダイアログ付きで初期化できる。
