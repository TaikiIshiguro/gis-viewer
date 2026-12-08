// 画面上部（スマホでは下部）に表示するお知らせ

import { h } from './util.js';

/**
 * @param {string} message
 * @param {'info'|'error'} type info は数秒で自動的に消える。error は閉じるまで残る。
 */
export function showNotice(message, type = 'info') {
  const box = document.getElementById('notice');
  const item = h(
    'div',
    { class: `notice__item notice__item--${type}`, role: type === 'error' ? 'alert' : 'status' },
    h('p', { text: message }),
    h(
      'button',
      { class: 'close-button', type: 'button', 'aria-label': 'お知らせを閉じる', onclick: () => item.remove() },
      createCloseIcon()
    )
  );
  box.append(item);
  if (type === 'info') setTimeout(() => item.remove(), 6000);
}

function createCloseIcon() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '20');
  svg.setAttribute('height', '20');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M6 6l12 12M18 6L6 18');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '2.2');
  path.setAttribute('stroke-linecap', 'round');
  svg.append(path);
  return svg;
}
