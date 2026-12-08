// GeoJSONレイヤーの描画・重なり順・スタイル・ラベル・ポップアップ

import { escapeHtml, formatValue } from './util.js';

const L = window.L;

/**
 * 既定の配色（Okabe-Ito 系の色覚多様性に配慮したパレット）。
 * 隣り合うレイヤーが似た色にならない順に並べている。
 */
export const PALETTE = ['#0072B2', '#D55E00', '#009E73', '#CC79A7', '#E69F00', '#56B4E9', '#8C564B', '#F0E442'];

/** レイヤーの既定設定 */
export function defaultSettings(info, index) {
  const color = PALETTE[index % PALETTE.length];
  const linesOnly = info.kinds.includes('line') && !info.kinds.includes('polygon');
  return {
    visible: true,
    labelProp: '',
    style: {
      pointColor: color,
      pointRadius: 6,
      fillColor: color,
      fillOpacity: 0.25,
      strokeColor: color,
      strokeWidth: linesOnly ? 3 : 2,
    },
  };
}

/**
 * 既定の重なり順（配列の先頭＝最前面）。
 * ポリゴン・ラインのレイヤーを下、ポイントのみのレイヤーを上にし、
 * それぞれファイル名の昇順に下から積み上げる。
 */
export function defaultOrder(infos) {
  const isShape = (i) => i.kinds.includes('polygon') || i.kinds.includes('line');
  const bottomToTop = [...infos.filter(isShape), ...infos.filter((i) => !isShape(i))];
  return bottomToTop.map((i) => i.id).reverse();
}

const isPointFeature = (f) => !!f.geometry && (f.geometry.type === 'Point' || f.geometry.type === 'MultiPoint');

export class LayerManager {
  /**
   * @param {L.Map} map
   * @param {object[]} infos data.js が返すレイヤー情報
   * @param {Record<string, object>} settings レイヤーIDごとの設定（参照を保持し、常に最新値を読む）
   */
  constructor(map, infos, settings) {
    this.map = map;
    this.settings = settings;
    this.order = [];
    this.entries = new Map();
    this.labelTimers = new Map();
    for (const info of infos) this.entries.set(info.id, this.#create(info));
  }

  #create(info) {
    const id = info.id;
    const onEachFeature = (feature, layer) => {
      layer.bindPopup(() => popupHtml(info.name, feature.properties), {
        maxWidth: 320,
        maxHeight: 320,
        autoPanPadding: [16, 16],
      });
    };
    const toCircle = (feature, latlng) => L.circleMarker(latlng, this.#pointStyle(id));

    // ポリゴン・ライン（同じレイヤー内でもポイントより下に描く）
    const shapes = L.geoJSON(info.data, {
      filter: (f) => !isPointFeature(f),
      style: () => this.#shapeStyle(id),
      pointToLayer: toCircle,
      onEachFeature,
    });
    // ポイント
    const points = L.geoJSON(info.data, {
      filter: isPointFeature,
      style: () => this.#pointStyle(id),
      pointToLayer: toCircle,
      onEachFeature,
    });

    const entry = { info, shapes, points, group: L.featureGroup([shapes, points]) };
    if (this.settings[id].visible) entry.group.addTo(this.map);
    this.#applyLabels(entry);
    return entry;
  }

  #pointStyle(id) {
    const s = this.settings[id].style;
    return { radius: s.pointRadius, fillColor: s.pointColor, fillOpacity: 1, color: '#ffffff', weight: 1.5, opacity: 1 };
  }

  #shapeStyle(id) {
    const s = this.settings[id].style;
    return {
      stroke: s.strokeWidth > 0,
      color: s.strokeColor,
      weight: s.strokeWidth,
      opacity: 0.9,
      fillColor: s.fillColor,
      fillOpacity: s.fillOpacity,
    };
  }

  #applyLabels(entry) {
    const { labelProp: prop, style } = this.settings[entry.info.id];
    const bind = (isPoint) => (layer) => {
      layer.unbindTooltip();
      if (!prop) return;
      const text = formatValue(layer.feature?.properties?.[prop]);
      if (!text) return;
      layer.bindTooltip(escapeHtml(text), {
        permanent: true,
        interactive: false,
        className: 'map-label',
        direction: isPoint ? 'right' : 'center',
        offset: isPoint ? [style.pointRadius + 3, 0] : [0, 0],
      });
    };
    entry.shapes.eachLayer(bind(false));
    entry.points.eachLayer(bind(true));
  }

  /** 表示中のレイヤーを、order の逆順（最背面→最前面）に前面へ移していく */
  #applyOrder() {
    for (const id of [...this.order].reverse()) {
      const e = this.entries.get(id);
      if (!e || !this.map.hasLayer(e.group)) continue;
      e.shapes.bringToFront();
      e.points.bringToFront();
    }
  }

  setOrder(order) {
    this.order = [...order];
    this.#applyOrder();
  }

  setVisible(id, visible) {
    const e = this.entries.get(id);
    if (visible) e.group.addTo(this.map);
    else e.group.remove();
    this.#applyOrder();
  }

  updateStyle(id, changedKey) {
    const e = this.entries.get(id);
    e.shapes.setStyle(this.#shapeStyle(id));
    e.points.setStyle(this.#pointStyle(id));
    // ポイントの大きさが変わったらラベル位置も調整（スライダー操作中は間引く）
    if (changedKey === 'pointRadius' && this.settings[id].labelProp) {
      clearTimeout(this.labelTimers.get(id));
      this.labelTimers.set(id, setTimeout(() => this.#applyLabels(e), 150));
    }
  }

  updateLabel(id) {
    this.#applyLabels(this.entries.get(id));
  }

  /** 設定全体を反映し直す（リセット時など） */
  refresh(id) {
    const e = this.entries.get(id);
    this.updateStyle(id);
    this.#applyLabels(e);
    const visible = this.settings[id].visible;
    if (visible !== this.map.hasLayer(e.group)) {
      if (visible) e.group.addTo(this.map);
      else e.group.remove();
    }
  }

  refreshAll() {
    for (const id of this.entries.keys()) this.refresh(id);
    this.#applyOrder();
  }

  /** 全レイヤー（非表示を含む）の範囲 */
  getBounds() {
    const bounds = L.latLngBounds([]);
    for (const e of this.entries.values()) {
      const b = e.group.getBounds();
      if (b.isValid()) bounds.extend(b);
    }
    return bounds;
  }
}

function popupHtml(title, properties) {
  const rows = Object.entries(properties || {})
    .map(([k, v]) => `<tr><th scope="row">${escapeHtml(k)}</th><td>${escapeHtml(formatValue(v))}</td></tr>`)
    .join('');
  const body = rows
    ? `<table class="popup__table"><tbody>${rows}</tbody></table>`
    : '<p class="popup__empty">属性情報はありません</p>';
  return `<div class="popup"><p class="popup__title">${escapeHtml(title)}</p>${body}</div>`;
}
