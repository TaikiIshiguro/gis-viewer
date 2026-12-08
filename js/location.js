// 現在地の取得と表示。位置情報はブラウザ内でのみ使い、外部には送信しない。

const L = window.L;
const FIRST_FIX_TIMEOUT = 8000;

/**
 * 現在地の追跡を開始する。
 * @returns {{ firstFix: Promise<L.LatLng|null>, getLatLng: () => L.LatLng|null }}
 */
export function startLocation(map) {
  const pane = map.createPane('locationPane');
  pane.style.zIndex = 620;
  pane.style.pointerEvents = 'none';
  const renderer = L.svg({ pane: 'locationPane' });

  let latlng = null;
  let accuracyCircle = null;
  let dot = null;
  let resolveFirst;
  const firstFix = new Promise((resolve) => (resolveFirst = resolve));

  if (!('geolocation' in navigator)) {
    resolveFirst(null);
    return { firstFix, getLatLng: () => null };
  }

  const timer = setTimeout(() => resolveFirst(null), FIRST_FIX_TIMEOUT);

  navigator.geolocation.watchPosition(
    (pos) => {
      latlng = L.latLng(pos.coords.latitude, pos.coords.longitude);
      const accuracy = pos.coords.accuracy || 0;
      if (!dot) {
        accuracyCircle = L.circle(latlng, {
          radius: accuracy, renderer, interactive: false,
          color: '#0017C1', weight: 1, opacity: 0.4, fillColor: '#0017C1', fillOpacity: 0.1,
        }).addTo(map);
        dot = L.circleMarker(latlng, {
          radius: 8, renderer, interactive: false,
          color: '#ffffff', weight: 3, fillColor: '#0017C1', fillOpacity: 1,
        }).addTo(map);
      } else {
        accuracyCircle.setLatLng(latlng).setRadius(accuracy);
        dot.setLatLng(latlng);
      }
      clearTimeout(timer);
      resolveFirst(latlng);
    },
    () => {
      clearTimeout(timer);
      resolveFirst(null);
    },
    { enableHighAccuracy: true, maximumAge: 30000, timeout: 20000 }
  );

  return { firstFix, getLatLng: () => latlng };
}

/** 現在地へ移動するボタン */
export function createLocateControl(locator, onUnavailable) {
  const Control = L.Control.extend({
    options: { position: 'bottomright' },
    onAdd(map) {
      const container = L.DomUtil.create('div', 'leaflet-bar leaflet-control');
      const button = L.DomUtil.create('a', 'leaflet-control-locate', container);
      button.href = '#';
      button.setAttribute('role', 'button');
      button.title = '現在地を表示';
      button.setAttribute('aria-label', '現在地を表示');
      button.innerHTML =
        '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="currentColor"/>' +
        '<circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="2"/>' +
        '<path d="M12 1v3.5M12 19.5V23M1 12h3.5M19.5 12H23" stroke="currentColor" stroke-width="2"/></svg>';
      L.DomEvent.disableClickPropagation(container);
      L.DomEvent.on(button, 'click', (e) => {
        L.DomEvent.preventDefault(e);
        const latlng = locator.getLatLng();
        if (latlng) map.setView(latlng, Math.max(map.getZoom(), 16));
        else onUnavailable();
      });
      return container;
    },
  });
  return new Control();
}
