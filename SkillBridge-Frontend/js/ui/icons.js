const NS = 'http://www.w3.org/2000/svg';

/** Icon definitions: [tag, attributes] lists. Nodes are created with createElementNS (no HTML parsing). */
const DEFS = {
  eye: [['path', { d: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z' }], ['circle', { cx: 12, cy: 12, r: 3 }]],
  eyeOff: [['path', { d: 'M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19M14.12 14.12a3 3 0 1 1-4.24-4.24' }], ['line', { x1: 1, y1: 1, x2: 23, y2: 23 }]],
  sun: [['circle', { cx: 12, cy: 12, r: 4 }], ['path', { d: 'M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41' }]],
  moon: [['path', { d: 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z' }]],
  menu: [['line', { x1: 3, y1: 6, x2: 21, y2: 6 }], ['line', { x1: 3, y1: 12, x2: 21, y2: 12 }], ['line', { x1: 3, y1: 18, x2: 21, y2: 18 }]],
  bookmark: [['path', { d: 'M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z' }]],
};

function build(name, { filled = false } = {}) {
  const svg = document.createElementNS(NS, 'svg');
  const attrs = { viewBox: '0 0 24 24', fill: filled ? 'currentColor' : 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false' };
  Object.entries(attrs).forEach(([k, v]) => svg.setAttribute(k, String(v)));
  DEFS[name].forEach(([tag, a]) => {
    const node = document.createElementNS(NS, tag);
    Object.entries(a).forEach(([k, v]) => node.setAttribute(k, String(v)));
    svg.append(node);
  });
  return svg;
}

export const icons = {
  eye: () => build('eye'),
  eyeOff: () => build('eyeOff'),
  sun: () => build('sun'),
  moon: () => build('moon'),
  menu: () => build('menu'),
  bookmark: () => build('bookmark'),
  bookmarkFilled: () => build('bookmark', { filled: true }),
};
