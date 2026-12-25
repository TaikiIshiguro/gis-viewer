// GeoJSONファイル一覧（geojson/index.json）と各GeoJSONの読み込み

const DIR = 'geojson/';
const INDEX_FILE = 'index.json';
const SETTINGS_FILE = 'settings.json';
const SHARP_KEY = '地図のにじみを防ぐ';

/**
 * アプリ全体の設定（geojson/settings.json）を読み込む。
 * ファイルや項目が無ければ既定値を使う。書き方に誤りがあれば error にメッセージを入れる。
 * @returns {Promise<{sharpTiles: boolean, error: string|null}>}
 */
export async function loadAppSettings() {
  try {
    const json = await fetchJson(DIR + SETTINGS_FILE);
    const unknown = Object.keys(json ?? {}).find((key) => key !== SHARP_KEY);
    if (unknown !== undefined) throw new Error(`「${unknown}」は指定できない項目名です`);
    const value = json?.[SHARP_KEY] ?? false;
    if (typeof value !== 'boolean') throw new Error(`「${SHARP_KEY}」は true か false を " で囲まずに書いてください`);
    return { sharpTiles: value, error: null };
  } catch (e) {
    const error = e.notFound ? null : `${DIR}${SETTINGS_FILE} を反映できませんでした（${describeError(e)}）`;
    return { sharpTiles: false, error };
  }
}

/**
 * index.json に記載されたGeoJSONをすべて読み込む。
 * 読み込めなかったファイルは errors にメッセージを入れ、他のファイルは表示を続ける。
 * @returns {Promise<{layers: object[], errors: string[]}>}
 */
export async function loadGeoJsonLayers() {
  let entries;
  try {
    entries = parseFileList(await fetchJson(DIR + INDEX_FILE));
  } catch (e) {
    return { layers: [], errors: [`${DIR}${INDEX_FILE} を読み込めませんでした（${describeError(e)}）`] };
  }

  const errors = [];
  const results = await Promise.all(
    entries.map(({ file, options }) =>
      loadLayer(file, options).catch((e) => {
        errors.push(`${DIR}${file} を読み込めませんでした（${describeError(e)}）`);
        return null;
      })
    )
  );
  return { layers: results.filter(Boolean), errors };
}

async function fetchJson(path) {
  const url = path.split('/').map(encodeURIComponent).join('/');
  // no-cache：更新を確実に反映しつつ、未変更なら304で軽く済ませる
  const res = await fetch(url, { cache: 'no-cache' });
  if (res.status === 404) throw Object.assign(new Error('ファイルが見つかりません'), { notFound: true });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function describeError(e) {
  if (e instanceof SyntaxError) return 'JSONの書き方に誤りがあります';
  return e.message || String(e);
}

/**
 * index.json の中身から読み込むファイルを取り出し、ファイル名の昇順に並べる。
 * 各要素はファイル名の文字列、または最初の表示の指定を添えた { "ファイル": 名前, … }。
 * @returns {{file: string, options: object}[]}
 */
function parseFileList(json) {
  const list = Array.isArray(json) ? json : json && Array.isArray(json.files) ? json.files : null;
  if (!list) throw new Error('ファイル名を [ ] で囲んだ一覧として記載してください');
  const entries = new Map();
  for (const item of list) {
    const { ファイル: name, ...options } = typeof item === 'string' ? { ファイル: item } : item ?? {};
    if (typeof name !== 'string') throw new Error('{ } の中には "ファイル": "ファイル名" を必ず記載してください');
    const file = name.trim().replace(/^\.?\//, '').replace(/^geojson\//, '');
    if (file && file !== INDEX_FILE && !entries.has(file)) entries.set(file, { file, options });
  }
  return [...entries.values()].sort((a, b) => a.file.localeCompare(b.file, 'ja', { numeric: true }));
}

async function loadLayer(file, options) {
  const json = await fetchJson(DIR + file);
  const features = toFeatures(json);

  const kinds = new Set();
  const keys = new Set();
  for (const f of features) {
    collectKinds(f.geometry, kinds);
    if (f.properties && typeof f.properties === 'object') {
      Object.keys(f.properties).forEach((k) => keys.add(k));
    }
  }
  if (kinds.size === 0) throw new Error('表示できる地物がありません');

  const baseName = file.replace(/\.(geo)?json$/i, '');
  return {
    id: file,
    options,
    name: typeof json.name === 'string' && json.name.trim() ? json.name.trim() : baseName,
    data: { type: 'FeatureCollection', features },
    kinds: ['polygon', 'line', 'point'].filter((k) => kinds.has(k)),
    propertyKeys: [...keys],
    featureCount: features.length,
  };
}

const GEOMETRY_TYPES = ['Point', 'MultiPoint', 'LineString', 'MultiLineString', 'Polygon', 'MultiPolygon', 'GeometryCollection'];

function toFeatures(json) {
  if (!json || typeof json !== 'object') throw new Error('GeoJSON形式ではありません');
  if (json.type === 'FeatureCollection' && Array.isArray(json.features)) {
    return json.features.filter((f) => f && f.type === 'Feature');
  }
  if (json.type === 'Feature') return [json];
  if (GEOMETRY_TYPES.includes(json.type)) return [{ type: 'Feature', geometry: json, properties: {} }];
  throw new Error('GeoJSON形式ではありません');
}

function collectKinds(geometry, kinds) {
  if (!geometry) return;
  switch (geometry.type) {
    case 'Point':
    case 'MultiPoint':
      kinds.add('point');
      break;
    case 'LineString':
    case 'MultiLineString':
      kinds.add('line');
      break;
    case 'Polygon':
    case 'MultiPolygon':
      kinds.add('polygon');
      break;
    case 'GeometryCollection':
      (geometry.geometries || []).forEach((g) => collectKinds(g, kinds));
      break;
  }
}
