// ベースマップの定義

const L = window.L;

/** 地図タイル画像の大きさ（px） */
export const TILE_SIZE = 256;

/**
 * 表示倍率が100%を超える環境で、タイル画像をどれだけ拡大して表示するか。
 *   0   … 拡大しない（最も鮮明だが、地図の文字が小さい）
 *   1   … 表示倍率どおりに拡大する（文字は大きいが、にじむ）
 * 鮮明さと文字の読みやすさのバランスで中間の値にしている。
 */
const ENLARGE_BLEND = 0.5;

/** タイル画像の1pxを、画面の何物理ピクセルで表示するか */
const tileScaleFor = (dpr) => 1 + Math.max(dpr - 1, 0) * ENLARGE_BLEND;

/** タイル画像の1pxあたりのCSSピクセル数の逆数（座標系の縮尺の基準） */
const ratioFor = (dpr) => dpr / tileScaleFor(dpr);

/**
 * 画面の表示倍率（devicePixelRatio）に合わせた座標系。
 * タイル画像の拡大率を ENLARGE_BLEND に応じて抑え、
 * 表示倍率が100%以外の環境でタイルが大きく引き伸ばされてにじむのを防ぐ。
 */
export function createCrs(dpr) {
  const ratio = ratioFor(dpr);
  return L.extend({}, L.CRS.EPSG3857, {
    scale: (zoom) => (TILE_SIZE / ratio) * Math.pow(2, zoom),
    zoom: (scale) => Math.log((scale * ratio) / TILE_SIZE) / Math.LN2,
  });
}

/** 表示倍率に応じたタイルの表示サイズ（CSS px） */
export const tileSizeFor = (dpr) => TILE_SIZE / ratioFor(dpr);

const GSI_ATTRIBUTION =
  '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">国土地理院</a>';

export const BASEMAPS = [
  {
    id: 'osm',
    name: 'OpenStreetMap',
    create: (tileSize) =>
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        tileSize,
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
      }),
  },
  {
    id: 'gsi-pale',
    name: '国土地理院地図（淡色）',
    create: (tileSize) =>
      L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png', {
        tileSize,
        minNativeZoom: 5,
        maxNativeZoom: 18,
        maxZoom: 19,
        attribution: GSI_ATTRIBUTION,
      }),
  },
  {
    id: 'gsi-photo',
    name: '国土地理院航空写真',
    create: (tileSize) =>
      L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg', {
        tileSize,
        minNativeZoom: 2,
        maxNativeZoom: 18,
        maxZoom: 19,
        attribution: GSI_ATTRIBUTION,
      }),
  },
];

export const DEFAULT_BASEMAP = BASEMAPS[0].id;
