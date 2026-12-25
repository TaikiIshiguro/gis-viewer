// geojson/index.json に書かれた「レイヤーの最初の表示」の指定を、既定設定に反映する

const STYLE_COLOR_KEYS = ['pointColor', 'fillColor', 'strokeColor'];

const color = (...keys) => ({
  parse: (v) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim() : undefined),
  apply: (settings, v) => keys.forEach((key) => (settings.style[key] = v)),
  hint: '"#EC0000" のように # と6桁の英数字で書いてください',
});

/** 範囲と刻みは、メニュー画面（panel.js）のスライダーに合わせる */
const number = (min, max, step, apply) => ({
  parse: (v) => (typeof v === 'number' && v >= min && v <= max ? Math.round(v / step) * step : undefined),
  apply,
  hint: `${min}〜${max} の数字を " で囲まずに書いてください`,
});

const strokeColor = color('strokeColor');
const strokeWidth = number(0, 10, 0.5, (s, v) => (s.style.strokeWidth = v));

/** 指定できる項目。上から順に反映するので、一括指定の「色」を先頭に置く。 */
const OPTIONS = {
  色: color(...STYLE_COLOR_KEYS),
  ポイントの色: color('pointColor'),
  ポイントの大きさ: number(2, 20, 1, (s, v) => (s.style.pointRadius = v)),
  塗りつぶしの色: color('fillColor'),
  // 画面と同じ「透明度」（0＝不透明）で指定し、内部では不透明度で保持する
  塗りつぶしの透明度: number(0, 100, 5, (s, v) => (s.style.fillOpacity = (100 - v) / 100)),
  線の色: strokeColor,
  線の太さ: strokeWidth,
  枠線の色: strokeColor,
  枠線の太さ: strokeWidth,
  ラベル: {
    parse: (v, info) => (v === '' || info.propertyKeys.includes(v) ? v : undefined),
    apply: (s, v) => (s.labelProp = v),
    hint: 'GeoJSONにある項目名を正確に書いてください',
  },
  最初から表示: {
    parse: (v) => (typeof v === 'boolean' ? v : undefined),
    apply: (s, v) => (s.visible = v),
    hint: 'true か false を " で囲まずに書いてください',
  },
};

/**
 * info.options の指定を settings に上書きする。
 * 誤りのある項目だけを無視し、その内容をメッセージで返す。
 * @returns {string[]}
 */
export function applyOptions(info, settings) {
  const errors = [];
  const report = (key, reason) => errors.push(`geojson/index.json の「${info.id}」の「${key}」を反映できませんでした（${reason}）`);

  for (const key of Object.keys(info.options)) {
    if (!Object.hasOwn(OPTIONS, key)) report(key, '指定できない項目名です');
  }
  for (const [key, option] of Object.entries(OPTIONS)) {
    if (!Object.hasOwn(info.options, key)) continue;
    const value = option.parse(info.options[key], info);
    if (value === undefined) report(key, option.hint);
    else option.apply(settings, value);
  }
  return errors;
}
