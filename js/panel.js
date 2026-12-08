// メニュー（設定パネル）の構築と操作

import { h } from './util.js';

const KIND_LABELS = { point: 'ポイント', line: 'ライン', polygon: 'ポリゴン' };

/**
 * @param {object} options
 * @param {{id: string, name: string}[]} options.basemaps
 * @param {string} options.basemapId
 * @param {(id: string) => void} options.onBasemap
 * @param {() => void} options.onResetAll
 */
export function createPanel({ basemaps, basemapId, onBasemap, onResetAll }) {
  const menuButton = document.getElementById('menu-button');
  const panel = document.getElementById('panel');
  const closeButton = document.getElementById('panel-close');
  const basemapList = document.getElementById('basemap-list');
  const layerList = document.getElementById('layer-list');
  let ctx = null; // setLayers で渡されるレイヤー情報

  // ---- 開閉 ----
  const isOpen = () => panel.classList.contains('is-open');
  function open() {
    panel.classList.add('is-open');
    panel.inert = false;
    menuButton.setAttribute('aria-expanded', 'true');
    closeButton.focus();
  }
  function close() {
    panel.classList.remove('is-open');
    panel.inert = true;
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.focus();
  }
  menuButton.addEventListener('click', () => (isOpen() ? close() : open()));
  closeButton.addEventListener('click', close);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen()) close();
  });

  // ---- ベースマップ ----
  for (const b of basemaps) {
    basemapList.append(
      h(
        'label',
        { class: 'radio' },
        h('input', {
          type: 'radio',
          name: 'basemap',
          value: b.id,
          checked: b.id === basemapId,
          onchange: (e) => e.target.checked && onBasemap(b.id),
        }),
        h('span', { text: b.name })
      )
    );
  }
  function setBasemap(id) {
    basemapList.querySelectorAll('input').forEach((input) => (input.checked = input.value === id));
  }

  document.getElementById('reset-all').addEventListener('click', () => {
    if (window.confirm('ベースマップとすべてのレイヤーの設定を初期状態に戻します。よろしいですか？')) onResetAll();
  });

  // ---- レイヤー ----
  /**
   * @param {object} context
   * @param {object[]} context.infos
   * @param {() => string[]} context.getOrder
   * @param {(id: string) => object} context.getSettings
   * @param {object} context.handlers visible/style/label/move/reset
   */
  function setLayers(context) {
    ctx = context;
    renderLayers();
  }

  /** レイヤー一覧を描画し直す。開いていた詳細設定と、指定されたボタンのフォーカスを復元する。 */
  function renderLayers(focus) {
    if (!ctx) return;
    const openIds = new Set(
      [...layerList.querySelectorAll('details[open]')].map((d) => d.closest('[data-id]').dataset.id)
    );
    const order = ctx.getOrder();
    if (order.length === 0) {
      layerList.replaceChildren(h('li', { class: 'layer-list__empty', text: '表示できるレイヤーがありません。' }));
      return;
    }
    layerList.replaceChildren(...order.map((id, pos) => buildCard(id, pos, order.length, openIds.has(id))));

    if (focus) {
      const card = [...layerList.children].find((li) => li.dataset.id === focus.id);
      if (!card) return;
      let target = card.querySelector(`[data-action="${focus.action}"]`);
      if (!target || target.disabled) target = card.querySelector('[data-action="up"]:not(:disabled), [data-action="down"]:not(:disabled)');
      target?.focus();
    }
  }

  function buildCard(id, pos, total, detailsOpen) {
    const info = ctx.infos.find((i) => i.id === id);
    const index = ctx.infos.indexOf(info);
    const uid = `layer-${index}`;
    const s = ctx.getSettings(id);
    const { handlers } = ctx;
    const hasPoint = info.kinds.includes('point');
    const hasLine = info.kinds.includes('line');
    const hasPolygon = info.kinds.includes('polygon');

    const swatch = h('span', { class: 'swatch', 'aria-hidden': 'true' });
    const updateSwatch = () => {
      const st = ctx.getSettings(id).style;
      if (hasPolygon) {
        swatch.className = 'swatch swatch--polygon';
        swatch.style.background = hexToRgba(st.fillColor, Math.max(st.fillOpacity, 0.15));
        swatch.style.borderColor = st.strokeColor;
      } else if (hasLine) {
        swatch.className = 'swatch swatch--line';
        swatch.style.background = st.strokeColor;
      } else {
        swatch.className = 'swatch swatch--point';
        swatch.style.background = st.pointColor;
      }
    };
    updateSwatch();

    const onStyle = (key) => (value) => {
      handlers.style(id, key, value);
      updateSwatch();
    };

    const fields = [];
    if (hasPoint) {
      if (hasPolygon || hasLine) fields.push(h('p', { class: 'group-label', text: 'ポイント' }));
      fields.push(colorField(`${uid}-pc`, 'ポイントの色', s.style.pointColor, onStyle('pointColor')));
      fields.push(
        rangeField(`${uid}-pr`, 'ポイントの大きさ', s.style.pointRadius, { min: 2, max: 20, step: 1 }, (v) => `${v}px`, onStyle('pointRadius'))
      );
    }
    if (hasPolygon) {
      if (hasPoint || hasLine) fields.push(h('p', { class: 'group-label', text: 'ポリゴン' }));
      fields.push(colorField(`${uid}-fc`, '塗りつぶしの色', s.style.fillColor, onStyle('fillColor')));
      // 画面上は「透明度」（0%＝不透明）として扱い、内部では不透明度で保持する
      fields.push(
        rangeField(
          `${uid}-fo`,
          '塗りつぶしの透明度',
          Math.round((1 - s.style.fillOpacity) * 100),
          { min: 0, max: 100, step: 5 },
          (v) => `${v}%`,
          (v) => onStyle('fillOpacity')(Math.round(100 - v) / 100)
        )
      );
    }
    if (hasPolygon || hasLine) {
      const lineLabel = hasPolygon ? (hasLine ? '枠線・線' : '枠線') : '線';
      fields.push(colorField(`${uid}-sc`, `${lineLabel}の色`, s.style.strokeColor, onStyle('strokeColor')));
      fields.push(
        rangeField(`${uid}-sw`, `${lineLabel}の太さ`, s.style.strokeWidth, { min: 0, max: 10, step: 0.5 }, (v) => `${v}px`, onStyle('strokeWidth'))
      );
    }

    const labelSelect = h(
      'select',
      { id: `${uid}-label`, onchange: (e) => handlers.label(id, e.target.value) },
      h('option', { value: '', text: '表示しない' }),
      info.propertyKeys.map((k) => h('option', { value: k, text: k }))
    );
    labelSelect.value = s.labelProp;
    fields.push(
      h('div', { class: 'field' }, h('label', { class: 'field__label', for: `${uid}-label`, text: '地図上に表示する項目（ラベル）' }), labelSelect)
    );
    fields.push(
      h('div', {},
        h('button', {
          class: 'button button--secondary button--small',
          type: 'button',
          onclick: () => handlers.reset(id),
          text: 'このレイヤーの設定を初期状態に戻す',
        })
      )
    );

    const kinds = info.kinds.map((k) => KIND_LABELS[k]).join('・');
    return h(
      'li',
      { class: 'layer-card', 'data-id': id },
      h(
        'div',
        { class: 'layer-card__head' },
        h(
          'label',
          { class: 'layer-card__toggle' },
          h('input', {
            type: 'checkbox',
            class: 'checkbox',
            checked: s.visible,
            onchange: (e) => handlers.visible(id, e.target.checked),
          }),
          swatch,
          h('span', { class: 'layer-card__name', text: info.name })
        ),
        h(
          'div',
          { class: 'layer-card__order' },
          h('button', {
            class: 'icon-button', type: 'button', 'data-action': 'up',
            'aria-label': `「${info.name}」を1つ上（手前）へ`, title: '上へ',
            disabled: pos === 0,
            onclick: () => handlers.move(id, -1),
          }, arrowIcon('up')),
          h('button', {
            class: 'icon-button', type: 'button', 'data-action': 'down',
            'aria-label': `「${info.name}」を1つ下（奥）へ`, title: '下へ',
            disabled: pos === total - 1,
            onclick: () => handlers.move(id, 1),
          }, arrowIcon('down'))
        )
      ),
      h('p', { class: 'layer-card__meta', text: `${kinds}・${info.featureCount}件` }),
      h(
        'details',
        { class: 'layer-card__details', open: detailsOpen },
        h('summary', { text: '表示の設定' }),
        h('div', { class: 'layer-card__body' }, fields)
      )
    );
  }

  return { setBasemap, setLayers, renderLayers };
}

function colorField(id, label, value, onInput) {
  const input = h('input', { type: 'color', id });
  input.value = value;
  input.addEventListener('input', () => onInput(input.value));
  return h('div', { class: 'field field--inline' }, h('label', { class: 'field__label', for: id, text: label }), input);
}

function rangeField(id, label, value, { min, max, step }, format, onInput) {
  const output = h('span', { class: 'field__value', 'aria-hidden': 'true' });
  const input = h('input', { type: 'range', id });
  // min/max/step を先に設定してから値を入れる（順序が逆だと値が丸められる）
  input.min = min;
  input.max = max;
  input.step = step;
  input.value = value;
  const update = () => {
    output.textContent = format(Number(input.value));
    input.setAttribute('aria-valuetext', format(Number(input.value)));
  };
  update();
  input.addEventListener('input', () => {
    update();
    onInput(Number(input.value));
  });
  return h('div', { class: 'field' }, h('label', { class: 'field__label', for: id }, label, output), input);
}

function arrowIcon(direction) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '20');
  svg.setAttribute('height', '20');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', direction === 'up' ? 'M5 15l7-7 7 7' : 'M5 9l7 7 7-7');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '2.5');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  svg.append(path);
  return svg;
}

function hexToRgba(hex, alpha) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return hex;
  return `rgba(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}, ${alpha})`;
}
