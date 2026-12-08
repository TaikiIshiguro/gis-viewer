// GeoJSONファイル一覧（geojson/index.json）と各GeoJSONの読み込み

const DIR = 'geojson/';
const INDEX_FILE = 'index.json';

/**
 * index.json に記載されたGeoJSONをすべて読み込む。
 * 読み込めなかったファイルは errors にメッセージを入れ、他のファイルは表示を続ける。
 * @returns {Promise<{layers: object[], errors: string[]}>}
 */
export async function loadGeoJsonLayers() {
  let files;
  try {
    files = parseFileList(await fetchJson(DIR + INDEX_FILE));
  } catch (e) {
    return { layers: [], errors: [`${DIR}${INDEX_FILE} を読み込めませんでした（${describeError(e)}）`] };
  }

  const errors = [];
  const results = await Promise.all(
    files.map((file) =>
      loadLayer(file).catch((e) => {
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
  if (res.status === 404) throw new Error('ファイルが見つかりません');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function describeError(e) {
  if (e instanceof SyntaxError) return 'JSONの書き方に誤りがあります';
  return e.message || String(e);
}

/** index.json の中身からファイル名の配列を取り出し、昇順に並べる */
function parseFileList(json) {
  const list = Array.isArray(json) ? json : json && Array.isArray(json.files) ? json.files : null;
  if (!list) throw new Error('ファイル名を [ ] で囲んだ一覧として記載してください');
  const names = list
    .filter((v) => typeof v === 'string')
    .map((v) => v.trim().replace(/^\.?\//, '').replace(/^geojson\//, ''))
    .filter((v) => v && v !== INDEX_FILE);
  return [...new Set(names)].sort((a, b) => a.localeCompare(b, 'ja', { numeric: true }));
}

async function loadLayer(file) {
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
