// 簡易GISビューワー：起動と全体の制御

import { loadGeoJsonLayers } from './data.js';
import { LayerManager, defaultSettings, defaultOrder } from './layers.js';
import { BASEMAPS, DEFAULT_BASEMAP, TILE_SIZE, createCrs, tileSizeFor } from './basemaps.js';
import { startLocation, createLocateControl } from './location.js';
import { createPanel } from './panel.js';
import { showNotice } from './notice.js';
import * as storage from './storage.js';
import { debounce } from './util.js';

const L = window.L;
const JAPAN_CENTER = [36.5, 137.5];
const FIT_OPTIONS = { padding: [32, 32], maxZoom: 17 };

// ---------- 地図 ----------
// 画面の表示倍率（Windowsの拡大率・ブラウザのズーム・高解像度ディスプレイ）
let pixelRatio = window.devicePixelRatio || 1;

const map = L.map('map', {
  crs: createCrs(pixelRatio),
  zoomControl: false,
  // Canvas描画で軽快に。タッチ端末では地物をタップしやすいよう判定を広げる
  renderer: L.canvas({ padding: 0.5, tolerance: L.Browser.touch ? 8 : 3 }),
  minZoom: 2,
  maxZoom: 19,
}).setView(JAPAN_CENTER, 5);

map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map);

const locator = startLocation(map);
createLocateControl(locator, () =>
  showNotice('現在地を取得できません。ブラウザの位置情報の利用を許可してください。')
).addTo(map);
L.control.zoom({ position: 'bottomright', zoomInTitle: '拡大', zoomOutTitle: '縮小' }).addTo(map);

// 利用者が地図を操作したら、後から届いた現在地で表示範囲を勝手に変えない
let userMovedMap = false;
['pointerdown', 'wheel', 'keydown'].forEach((type) =>
  map.getContainer().addEventListener(type, () => (userMovedMap = true), { once: true, passive: true })
);

// ---------- ベースマップ ----------
const tileLayers = new Map();
let currentTile = null;
let basemapId = BASEMAPS.some((b) => b.id === storage.loadBasemap()) ? storage.loadBasemap() : DEFAULT_BASEMAP;

function setBasemap(id, save = true) {
  const def = BASEMAPS.find((b) => b.id === id);
  if (!tileLayers.has(id)) tileLayers.set(id, def.create(tileSizeFor(pixelRatio)));
  if (currentTile) map.removeLayer(currentTile);
  currentTile = tileLayers.get(id).addTo(map);
  basemapId = id;
  if (save) storage.saveBasemap(id);
  alignTiles();
}

// タイルが物理ピクセルの境目からずれた位置（例：0.5px）に置かれるとにじむため、
// 移動・拡大縮小のたびにタイル全体を最寄りの物理ピクセルへ寄せる
function alignTiles() {
  const container = currentTile?.getContainer();
  if (!container) return;
  // 拡大縮小の途中で残っている前の段階のタイルではなく、原寸表示のタイルを基準にする
  const imgs = [...container.querySelectorAll('img')];
  const img =
    imgs.find((i) => Math.abs(i.getBoundingClientRect().width * pixelRatio - TILE_SIZE) < 0.5) || imgs[0];
  if (!img) return;
  const rect = img.getBoundingClientRect();
  const fraction = (v) => v * pixelRatio - Math.round(v * pixelRatio);
  const [x, y] = (container.style.translate || '0px 0px').split(' ').map((v) => parseFloat(v) || 0);
  container.style.translate = `${x - fraction(rect.left) / pixelRatio}px ${(y || 0) - fraction(rect.top) / pixelRatio}px`;
}
map.on('moveend zoomend viewreset', alignTiles);
setBasemap(basemapId, false);

// 表示中に倍率が変わったら（ブラウザのズーム、別のディスプレイへの移動など）座標系とタイルを作り直す
function watchPixelRatio() {
  window
    .matchMedia(`(resolution: ${pixelRatio}dppx)`)
    .addEventListener('change', () => {
      const ratio = window.devicePixelRatio || 1;
      if (ratio !== pixelRatio) {
        pixelRatio = ratio;
        const center = map.getCenter();
        const zoom = map.getZoom();
        map.options.crs = createCrs(ratio);
        tileLayers.forEach((layer) => (layer.options.tileSize = tileSizeFor(ratio)));
        map.setView(center, zoom, { reset: true });
      }
      watchPixelRatio();
    }, { once: true });
}
watchPixelRatio();

// ---------- メニュー ----------
let resetAll = () => {};
const panel = createPanel({
  basemaps: BASEMAPS,
  basemapId,
  onBasemap: (id) => setBasemap(id),
  onResetAll: () => resetAll(),
});

// ---------- レイヤー ----------
init();

async function init() {
  const { layers: infos, errors } = await loadGeoJsonLayers();
  errors.forEach((message) => showNotice(message, 'error'));

  const defaults = new Map(infos.map((info, i) => [info.id, defaultSettings(info, i)]));
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const signature = storage.makeSignature(infos);
  const saved = storage.loadLayerSettings(signature);

  // 状態：order は先頭が最前面。settings はレイヤーIDごとの設定。
  const state = { order: defaultOrder(infos), settings: {} };
  for (const info of infos) state.settings[info.id] = restoreSettings(info, defaults.get(info.id), saved?.layers?.[info.id]);
  if (saved && isSameSet(saved.order, state.order)) state.order = [...saved.order];

  const manager = new LayerManager(map, infos, state.settings);
  manager.setOrder(state.order);

  const persist = debounce(() => storage.saveLayerSettings(signature, state.order, state.settings), 300);

  panel.setLayers({
    infos,
    getOrder: () => state.order,
    getSettings: (id) => state.settings[id],
    handlers: {
      visible(id, visible) {
        state.settings[id].visible = visible;
        manager.setVisible(id, visible);
        persist();
      },
      style(id, key, value) {
        state.settings[id].style[key] = value;
        manager.updateStyle(id, key);
        persist();
      },
      label(id, prop) {
        state.settings[id].labelProp = prop;
        manager.updateLabel(id);
        persist();
      },
      move(id, delta) {
        const from = state.order.indexOf(id);
        const to = from + delta;
        if (to < 0 || to >= state.order.length) return;
        [state.order[from], state.order[to]] = [state.order[to], state.order[from]];
        manager.setOrder(state.order);
        persist();
        panel.renderLayers({ id, action: delta < 0 ? 'up' : 'down' });
      },
      reset(id) {
        state.settings[id] = clone(defaults.get(id));
        manager.refresh(id);
        manager.setOrder(state.order);
        persist();
        panel.renderLayers();
      },
    },
  });

  resetAll = () => {
    storage.clearAll();
    for (const info of infos) state.settings[info.id] = clone(defaults.get(info.id));
    state.order = defaultOrder(infos);
    manager.setOrder(state.order);
    manager.refreshAll();
    setBasemap(DEFAULT_BASEMAP, false);
    panel.setBasemap(DEFAULT_BASEMAP);
    panel.renderLayers();
    showNotice('設定を初期状態に戻しました。');
  };

  // ---------- 初期表示範囲 ----------
  const dataBounds = manager.getBounds();
  if (dataBounds.isValid()) map.fitBounds(dataBounds, FIT_OPTIONS);

  const here = await locator.firstFix;
  if (!here || userMovedMap) return;
  if (dataBounds.isValid()) {
    // 現在地を中心に、全レイヤーが収まる範囲
    const dLat = Math.max(Math.abs(dataBounds.getNorth() - here.lat), Math.abs(dataBounds.getSouth() - here.lat));
    const dLng = Math.max(Math.abs(dataBounds.getEast() - here.lng), Math.abs(dataBounds.getWest() - here.lng));
    if (dLat === 0 && dLng === 0) map.setView(here, 16);
    else
      map.fitBounds(
        [
          [Math.max(here.lat - dLat, -85), here.lng - dLng],
          [Math.min(here.lat + dLat, 85), here.lng + dLng],
        ],
        FIT_OPTIONS
      );
  } else {
    map.setView(here, 15);
  }
}

/** 保存済み設定を、型が正しい項目だけ既定値に上書きして復元する */
function restoreSettings(info, defaults, saved) {
  const result = JSON.parse(JSON.stringify(defaults));
  if (!saved || typeof saved !== 'object') return result;
  if (typeof saved.visible === 'boolean') result.visible = saved.visible;
  if (typeof saved.labelProp === 'string' && info.propertyKeys.includes(saved.labelProp)) result.labelProp = saved.labelProp;
  if (saved.style && typeof saved.style === 'object') {
    for (const key of Object.keys(result.style)) {
      if (typeof saved.style[key] === typeof result.style[key]) result.style[key] = saved.style[key];
    }
  }
  return result;
}

function isSameSet(a, b) {
  return Array.isArray(a) && a.length === b.length && new Set(a).size === a.length && b.every((id) => a.includes(id));
}
