import { el } from '../utils/dom.js';

let activeCount = 0;

/**
 * openModal({ title, body: Node|string, actions: [{ label, variant: 'primary'|'outline'|'danger', onClick }], wide })
 * An action's onClick may be async; return false to keep the dialog open (e.g. validation failed).
 * Returns { close, root }.
 */
export function openModal({ title, body, actions = [], wide = false, onClose } = {}) {
  const previouslyFocused = document.activeElement;
  const titleId = `modal-title-${Date.now()}-${activeCount++}`;
  const buttons = el('div', { class: 'modal-buttons' });
  const box = el('div', { class: `modal-box${wide ? ' modal-wide' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId },
    el('h2', { id: titleId, text: title }),
    typeof body === 'string' ? el('p', { text: body }) : body,
    buttons);
  const root = el('div', { class: 'modal-overlay open' }, box);

  const close = (result) => {
    document.removeEventListener('keydown', onKey);
    root.remove();
    if (!document.querySelector('.modal-overlay.open')) document.body.style.overflow = '';
    if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    if (onClose) onClose(result);
  };
  const onKey = (event) => { if (event.key === 'Escape') close(false); };

  actions.forEach((action) => {
    const className = { primary: 'btn', outline: 'btn-outline', danger: 'btn-danger' }[action.variant || 'primary'];
    const button = el('button', { type: 'button', class: className, text: action.label });
    button.addEventListener('click', async () => {
      if (button.disabled) return;
      buttons.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      try {
        const result = action.onClick ? await action.onClick({ close, button }) : undefined;
        if (result !== false) close(true);
      } finally {
        buttons.querySelectorAll('button').forEach((b) => { b.disabled = false; });
      }
    });
    buttons.append(button);
  });

  root.addEventListener('mousedown', (event) => { if (event.target === root) close(false); });
  document.addEventListener('keydown', onKey);
  document.body.append(root);
  document.body.style.overflow = 'hidden';
  (box.querySelector('input, textarea, select') || buttons.querySelector('button.btn, button.btn-danger') || box).focus?.();
  return { close, root };
}

/** confirmDialog({ title, message, confirmLabel, danger }) -> Promise<boolean> */
export function confirmDialog({ title = 'Are you sure?', message = '', confirmLabel = 'Confirm', cancelLabel = 'Cancel', danger = false } = {}) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => { if (!settled) { settled = true; resolve(value); } };
    openModal({
      title,
      body: message,
      actions: [
        { label: cancelLabel, variant: 'outline', onClick: () => { finish(false); } },
        { label: confirmLabel, variant: danger ? 'danger' : 'primary', onClick: () => { finish(true); } },
      ],
      onClose: () => finish(false),
    });
  });
}
