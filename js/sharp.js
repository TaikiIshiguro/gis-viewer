// 背景地図のにじみ対策（geojson/settings.json の「地図のにじみを防ぐ」が true のときだけ使う）

const L = window.L;
const TILE_PX = 256;

/**
 * 地図画像の1ピクセルを画面の1ピクセルに合わせて表示する。
 * 引き伸ばさないためくっきりするが、地図の文字は表示倍率の分だけ小さくなる。
 * 地図を作る前に呼ぶこと。
 */
export function enableSharpTiles() {
  let ratio = window.devicePixelRatio || 1;

  // タイルの大きさと地図の縮尺を、そろって倍率分だけ小さくする
  L.GridLayer.include({
    getTileSize: () => L.point(TILE_PX / ratio, TILE_PX / ratio),
  });
  L.Map.mergeOptions({
    crs: L.extend({}, L.CRS.EPSG3857, {
      scale: (zoom) => (TILE_PX / ratio) * 2 ** zoom,
      zoom: (scale) => Math.log2((scale * ratio) / TILE_PX),
    }),
  });

  L.Map.addInitHook(function () {
    const pane = this.getPane('tilePane');

    // タイルが画面のピクセルの境目からずれるとにじむため、ずれの分だけ動かす
    const align = () => {
      pane.style.translate = 'none';
      const tile = [...pane.querySelectorAll('img')]
        .map((img) => img.getBoundingClientRect())
        .find((rect) => Math.abs(rect.width * ratio - TILE_PX) < 0.5);
      if (!tile) return;
      const shift = (v) => Math.round(v * ratio) / ratio - v;
      pane.style.translate = `${shift(tile.left)}px ${shift(tile.top)}px`;
    };
    // Leaflet がタイルを並べ終えてから合わせる
    this.on('moveend layeradd', () => requestAnimationFrame(align));

    // 表示中にブラウザのズームやモニターが変わったら、新しい倍率で描き直す
    const followRatio = () => {
      const next = window.devicePixelRatio || 1;
      if (next === ratio) return;
      const center = this.getCenter(); // 縮尺が変わる前に取得する
      ratio = next;
      this.setView(center, this.getZoom(), { reset: true });
      watchRatio();
    };
    const watchRatio = () =>
      window.matchMedia(`(resolution: ${ratio}dppx)`).addEventListener('change', followRatio, { once: true });
    watchRatio();
    window.addEventListener('resize', followRatio);
  });
}
