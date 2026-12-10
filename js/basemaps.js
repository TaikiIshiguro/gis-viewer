// ベースマップの定義

const L = window.L;

/** 地図タイル画像の大きさ（px） */
export const TILE_SIZE = 256;

/**
 * 画面の表示倍率（devicePixelRatio）に合わせた座標系。
 * タイル画像の1pxが画面の1物理ピクセルに対応するよう地図の縮尺を調整し、
 * 表示倍率が100%以外の環境でタイルが引き伸ばされてにじむのを防ぐ。
 */
export function createCrs(ratio) {
  return L.extend({}, L.CRS.EPSG3857, {
    scale: (zoom) => (TILE_SIZE / ratio) * Math.pow(2, zoom),
    zoom: (scale) => Math.log((scale * ratio) / TILE_SIZE) / Math.LN2,
  });
}

/** 表示倍率に応じたタイルの表示サイズ（CSS px） */
export const tileSizeFor = (ratio) => TILE_SIZE / ratio;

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
