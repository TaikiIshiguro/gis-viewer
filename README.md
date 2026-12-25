# 簡易GISビューワー

GeoJSON ファイルの内容を地図上に表示する、シンプルな Web 地図アプリです。
GitHub Pages で公開し、パソコンやスマートフォンのブラウザから利用できます。

**すぐに試す：<https://taikiishiguro.github.io/gis-viewer/>**

**地図データの更新は「`geojson` フォルダのファイルを差し替えて、一覧ファイルを書き換える」だけ**で完了します。HTML や JavaScript を編集する必要はありません。

## 主な機能

- ベースマップの切り替え（OpenStreetMap／国土地理院地図（淡色）／国土地理院航空写真）
- 現在地の表示、縮尺の表示
- GeoJSON の各ファイルをレイヤーとして表示（ポイント・ライン・ポリゴンに対応）
- レイヤーごとの操作
  - 表示・非表示、重なり順の並べ替え
  - 色・大きさ・透明度・線の太さの変更
  - 地図上に表示する項目（ラベル）の選択
  - 地物をクリック／タップすると、すべての属性をポップアップで表示
- 操作した設定はブラウザに自動保存され、次回アクセス時も引き継がれます

操作メニューは画面左上の「メニュー」ボタンから開きます。

---

## 地図データ（GeoJSON）の更新方法

### 作業はこの 2 つだけ

1. `geojson` フォルダに GeoJSON ファイルを追加・差し替え・削除する
2. `geojson/index.json` に、表示したいファイル名を書く

### `geojson/index.json` の書き方

表示したいファイル名を `"` で囲み、`,`（カンマ）で区切って `[ ]` の中に並べます。

```json
[
  "01_公園.geojson",
  "02_避難所.geojson",
  "03_浸水想定区域.geojson"
]
```

**注意点**

- 最後の行の後ろには `,` を付けないでください（付けるとエラーになります）。
- ファイル名は大文字・小文字も含めて正確に書いてください。
- 一覧に書いていないファイルは表示されません。

### ファイル名の付け方

- レイヤーはファイル名の順（昇順）に並びます。`01_`、`02_` のように先頭に番号を付けると、順番を決めやすくなります。
- 初期状態では、ポリゴン（面）のレイヤーが下、ポイント（点）のレイヤーが上に表示されます。
- メニューに表示されるレイヤー名は、ファイル名から拡張子を除いたものです（GeoJSON 内に `"name"` がある場合はその値）。

### GeoJSON ファイルの条件

- 文字コードは **UTF-8**
- 座標系は **WGS84（経度・緯度）**。QGIS 等から書き出す場合は「EPSG:4326」を選んでください。
- 拡張子は `.geojson` または `.json`

### 設定のリセットについて

- ファイルの追加・削除・名前の変更などで **レイヤーの構成が変わると、利用者が保存していた表示設定は自動的に初期状態に戻ります。**
- 地物の追加や属性値の修正だけなら、利用者の設定はそのまま引き継がれます。
- 利用者自身も、メニュー下部の「すべての設定を初期状態に戻す」でリセットできます。

### うまく表示されないとき

画面上に赤いメッセージが出た場合は、その内容を確認してください。

| メッセージ | 主な原因 |
|---|---|
| ファイルが見つかりません | `index.json` に書いたファイル名と実際のファイル名が違う |
| JSONの書き方に誤りがあります | `index.json` や GeoJSON の `,` や `"` の過不足（特に最後のカンマ） |
| GeoJSON形式ではありません | GeoJSON ではないファイルを指定している |
| 表示できる地物がありません | ファイルに地物（座標）が含まれていない |

---

## レイヤーの最初の表示（色など）を変える方法

何も指定しなければ、色はファイル名の順に自動で割り当てられます。変えたい場合は、次の方法で指定できます。JavaScript の編集が必要ですが、値の書き換えか行の追加だけで済みます。

### 色の割り当てを変える

`js/layers.js` の `PALETTE` の色を書き換えます。**ファイル名の順**に、1番目のファイルが1番目の色、2番目のファイルが2番目の色になります（9番目以降は最初の色に戻ります）。

```js
export const PALETTE = ['#0072B2', '#D55E00', '#009E73', /* … */];
```

### すべてのレイヤーの大きさ・透明度などを変える

`js/layers.js` の `defaultSettings` の中にある値を書き換えます。

### 特定のレイヤーだけ変える

`js/app.js` の `const defaults = new Map(…);` の行のすぐ下に、変えたいレイヤーの分だけ行を追加します。

```js
  // 避難所：赤く、大きめのポイントにする
  Object.assign(defaults.get('02_避難所.geojson')?.style ?? {}, { pointColor: '#EC0000', pointRadius: 10 });
  // 避難所：「名称」を地図上に表示する
  Object.assign(defaults.get('02_避難所.geojson') ?? {}, { labelProp: '名称' });
  // 散策ルート：最初は非表示にする
  Object.assign(defaults.get('04_散策ルート.geojson') ?? {}, { visible: false });
```

ファイル名は `geojson/index.json` に書いたものと同じにします。ファイル名を変えたときは、ここも書き換えてください（一致しない行は無視されます）。

### 指定できる項目

| 項目 | 内容 | 初期値 |
|---|---|---|
| `pointColor` | ポイントの色 | `PALETTE` の色 |
| `pointRadius` | ポイントの大きさ（半径 2〜20） | `6` |
| `fillColor` | ポリゴンの塗りつぶしの色 | `PALETTE` の色 |
| `fillOpacity` | 塗りつぶしの濃さ（`0`＝透明、`1`＝不透明） | `0.25` |
| `strokeColor` | 枠線・線の色 | `PALETTE` の色 |
| `strokeWidth` | 枠線・線の太さ（0〜10） | `2`（ラインのみのレイヤーは `3`） |
| `labelProp` | 地図上に表示する項目名（`''`＝表示しない） | `''` |
| `visible` | 最初から表示するか（`true`／`false`） | `true` |

特定のレイヤーだけ変える場合、`labelProp` と `visible` は、上の例のとおり `?.style` を付けない書き方にします。

> すでにレイヤーの設定を変更したことがある利用者には、その人が保存した設定が優先されます。新しい初期表示は「すべての設定を初期状態に戻す」を押すと反映されます。

---

## 表示倍率と地図のにじみについて

パソコンの画面の拡大率（Windows の「拡大縮小」など）やブラウザのズームが 100% より大きいと、背景の地図が少しにじんで見えます。スマートフォンなどの高精細な画面でも同じです。

背景の地図は文字も含めて1枚の画像として配信されており、倍率に合わせて引き伸ばして表示するためです。にじみを防ぐために引き伸ばしをやめると、今度は地図の文字が小さくなります。このアプリでは**文字の読みやすさを優先し、引き伸ばして表示**しています。GeoJSON のレイヤーやメニューはにじみません。

| | 初期設定 | にじまない設定 |
|---|---|---|
| 地図の見え方 | 少しにじむ | くっきりする |
| 地図の文字 | 他の表示と釣り合う大きさ | 小さくなる（倍率 150% で約 3 分の 2） |
| 地図画像の通信量 | 標準 | 増える（倍率 150% で約 2 倍） |

### 文字が小さくなっても、にじまない設定にする方法

`js/app.js` の `const L = window.L;` の行のすぐ下に、次のコードをそのまま貼り付けます。元に戻すときは、貼り付けた部分を削除します。

```js
// 地図画像の1ピクセルを画面の1ピクセルに合わせ、にじみを防ぐ（文字は小さくなる）
const ratio = window.devicePixelRatio || 1;
L.GridLayer.mergeOptions({ tileSize: 256 / ratio });
L.Map.mergeOptions({
  crs: L.extend({}, L.CRS.EPSG3857, {
    scale: (zoom) => (256 / ratio) * 2 ** zoom,
    zoom: (scale) => Math.log2((scale * ratio) / 256),
  }),
});
L.Map.addInitHook(function () {
  const pane = this.getPane('tilePane');
  const align = () => {
    pane.style.translate = 'none';
    const tile = [...pane.querySelectorAll('img')]
      .map((img) => img.getBoundingClientRect())
      .find((rect) => Math.abs(rect.width * ratio - 256) < 0.5);
    if (!tile) return;
    const shift = (v) => Math.round(v * ratio) / ratio - v;
    pane.style.translate = `${shift(tile.left)}px ${shift(tile.top)}px`;
  };
  this.on('moveend layeradd', () => requestAnimationFrame(align));
});
```

- ページを開いたまま倍率を変えたときは、再読み込みすると新しい倍率に合います。
- 最大まで拡大したときの国土地理院の地図・航空写真は、元の画像がないため引き伸ばされ、にじみます。

---

## GitHub Pages での公開手順

1. このリポジトリを GitHub に push する
2. リポジトリの「Settings」→「Pages」を開く
3. 「Build and deployment」の Source を **Deploy from a branch** にし、Branch を **main**／**/(root)** にして保存
4. 数分後、表示される URL（`https://<ユーザー名>.github.io/<リポジトリ名>/`）でアクセスできます

> 現在地の表示には HTTPS が必要です。GitHub Pages は HTTPS で公開されるため、そのまま利用できます。

## 手元のパソコンで確認する方法

`index.html` をダブルクリックして開くだけでは、ブラウザの制限により GeoJSON を読み込めません。
簡易的な Web サーバーを起動して確認してください（Python がインストールされている場合）。

```
python -m http.server 8000
```

ブラウザで `http://localhost:8000/` を開きます。

---

## ファイル構成

```
/
├─ index.html          … ページ本体
├─ favicon.svg         … ファビコン
├─ css/style.css       … デザイン（デジタル庁デザインシステム準拠）
├─ js/
│   ├─ app.js          … 起動・全体制御
│   ├─ data.js         … GeoJSON の読み込み
│   ├─ layers.js       … レイヤーの描画・スタイル・ラベル・ポップアップ
│   ├─ panel.js        … メニュー画面
│   ├─ basemaps.js     … ベースマップの定義
│   ├─ location.js     … 現在地の表示
│   ├─ storage.js      … 設定の保存
│   ├─ notice.js       … お知らせ表示
│   └─ util.js         … 共通処理
├─ geojson/            … ★地図データ（保守で触るのはここだけ）
│   ├─ index.json      … 読み込むファイルの一覧
│   └─ *.geojson       … サンプルデータ（架空のデータです）
└─ docs/設計書.md      … 設計書
```

## 技術情報

- HTML / CSS / JavaScript（ES Modules）のみ。ビルド作業は不要です。
- 地図ライブラリ：[Leaflet](https://leafletjs.com/) 1.9.4（CDN から読み込み）
- UI は[デジタル庁デザインシステム](https://www.digital.go.jp/policies/servicedesign/designsystem)に準拠しています。

## プライバシー

- 利用者の位置情報や設定を外部に送信することはありません。
  - 現在地は地図上への表示にのみ使用します。
  - 表示設定は利用者のブラウザ（LocalStorage）にのみ保存されます。
- アクセス解析やWebフォントなどの外部サービスは使用していません。
- 通信するのは、Leaflet 本体の読み込みと、地図画像（タイル）の取得のみです。

## 出典

- © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors
- [地理院タイル](https://maps.gsi.go.jp/development/ichiran.html)（国土地理院）
- サンプルの GeoJSON はすべて架空のデータです。
