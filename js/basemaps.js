// ベースマップの定義

const L = window.L;

const GSI_ATTRIBUTION =
  '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">国土地理院</a>';

export const BASEMAPS = [
  {
    id: 'osm',
    name: 'OpenStreetMap',
    create: () =>
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
      }),
  },
  {
    id: 'gsi-pale',
    name: '国土地理院地図（淡色）',
    create: () =>
      L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png', {
        minNativeZoom: 5,
        maxNativeZoom: 18,
        maxZoom: 19,
        attribution: GSI_ATTRIBUTION,
      }),
  },
  {
    id: 'gsi-photo',
    name: '国土地理院航空写真',
    create: () =>
      L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg', {
        minNativeZoom: 2,
        maxNativeZoom: 18,
        maxZoom: 19,
        attribution: GSI_ATTRIBUTION,
      }),
  },
];

export const DEFAULT_BASEMAP = BASEMAPS[0].id;
