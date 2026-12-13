import { el } from '../utils/dom.js';

/**
 * renderPagination(container, infoNode, { page, pages, total, per_page }, goTo)
 * Shows Prev / numbered / Next buttons. Hidden when there is only one page.
 */
export function renderPagination(container, infoNode, pagination, goTo) {
  const { page = 1, pages = 1, total = 0, per_page: perPage = 10 } = pagination || {};
  if (infoNode) {
    if (total > 0) {
      const from = (page - 1) * perPage + 1;
      const to = Math.min(total, page * perPage);
      infoNode.textContent = `Showing ${from}–${to} of ${total}`;
      infoNode.hidden = false;
    } else infoNode.hidden = true;
  }
  if (pages <= 1) { container.hidden = true; container.replaceChildren(); return; }
  container.hidden = false;

  const button = (label, target, { current = false, disabled = false, aria } = {}) => {
    const b = el('button', { type: 'button', class: current ? 'current' : null, text: label, 'aria-label': aria || null, 'aria-current': current ? 'page' : null });
    b.disabled = disabled;
    if (!disabled && !current) b.addEventListener('click', () => goTo(target));
    return b;
  };

  const numbers = new Set([1, pages, page - 1, page, page + 1]);
  const list = [...numbers].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  const nodes = [button('‹', page - 1, { disabled: page <= 1, aria: 'Previous page' })];
  let last = 0;
  for (const n of list) {
    if (n - last > 1) nodes.push(el('span', { class: 'gray', text: '…' }));
    nodes.push(button(String(n), n, { current: n === page, aria: `Page ${n}` }));
    last = n;
  }
  nodes.push(button('›', page + 1, { disabled: page >= pages, aria: 'Next page' }));
  container.replaceChildren(...nodes);
}
