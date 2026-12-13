import { el } from '../utils/dom.js';

/**
 * Disables a button while an async action runs (prevents double submits) and shows a spinner.
 * Usage: await withLoading(button, 'Signing in…', async () => { ... })
 */
export async function withLoading(button, busyLabel, task) {
  if (!button) return task();
  if (button.getAttribute('aria-busy') === 'true') return undefined; // already running: ignore repeated clicks
  const original = Array.from(button.childNodes);
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  if (busyLabel) button.replaceChildren(el('span', { class: 'spinner', 'aria-hidden': 'true' }), busyLabel);
  try {
    return await task();
  } finally {
    button.disabled = false;
    button.removeAttribute('aria-busy');
    button.replaceChildren(...original);
  }
}

/** Run `task` while disabling several controls (e.g. a <select> in a table row). */
export async function withDisabled(controls, task) {
  const list = [controls].flat().filter(Boolean);
  list.forEach((c) => { c.disabled = true; });
  try { return await task(); } finally { list.forEach((c) => { c.disabled = false; }); }
}

export function showLoading(container, text = 'Loading…') {
  container.replaceChildren(el('div', { class: 'page-loading', role: 'status' }, el('span', { class: 'spinner', 'aria-hidden': 'true' }), text));
}

export function showSkeleton(container, count = 3) {
  container.replaceChildren(...Array.from({ length: count }, () => el('div', { class: 'skeleton', 'aria-hidden': 'true' })));
}

/** Loading placeholder row for a table body. */
export function tableLoading(tbody, columns) {
  tbody.replaceChildren(el('tr', {}, el('td', { class: 'empty-cell', colspan: columns }, el('span', { class: 'spinner', 'aria-hidden': 'true' }), 'Loading…')));
}

export function tableMessage(tbody, columns, text) {
  tbody.replaceChildren(el('tr', {}, el('td', { class: 'empty-cell', colspan: columns, text })));
}
