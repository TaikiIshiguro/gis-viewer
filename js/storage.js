// ユーザー設定の保存（LocalStorage）。外部には一切送信しない。

const LAYER_KEY = 'gis-viewer:layers';
const BASEMAP_KEY = 'gis-viewer:basemap';

/**
 * レイヤー構成のシグネチャ（ファイル名＋ジオメトリ種別）。
 * これが変わったら保存済みのレイヤー設定を破棄する。
 */
export function makeSignature(layers) {
  return JSON.stringify(layers.map((l) => [l.id, l.kinds.join('+')]));
}

/** 構成が一致する場合のみ保存済み設定を返す。一致しなければ古い設定を消去する。 */
export function loadLayerSettings(signature) {
  try {
    const raw = localStorage.getItem(LAYER_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    if (saved && saved.signature === signature) return saved;
    localStorage.removeItem(LAYER_KEY);
  } catch {
    /* 保存領域が使えない環境では何もしない */
  }
  return null;
}

export function saveLayerSettings(signature, order, layers) {
  try {
    localStorage.setItem(LAYER_KEY, JSON.stringify({ signature, order, layers }));
  } catch {
    /* 容量超過・プライベートモード等は無視 */
  }
}

export function clearAll() {
  try {
    localStorage.removeItem(LAYER_KEY);
    localStorage.removeItem(BASEMAP_KEY);
  } catch {
    /* noop */
  }
}

export function loadBasemap() {
  try {
    return localStorage.getItem(BASEMAP_KEY);
  } catch {
    return null;
  }
}

export function saveBasemap(id) {
  try {
    localStorage.setItem(BASEMAP_KEY, id);
  } catch {
    /* noop */
  }
}
