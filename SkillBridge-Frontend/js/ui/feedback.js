import { el, $, $$ } from '../utils/dom.js';
import { takeFlash } from '../core/session.js';

/* ---------- toasts ---------- */
let container = null;

function ensureContainer() {
  if (!container || !document.body.contains(container)) {
    container = el('div', { class: 'toast-container', role: 'region', 'aria-label': 'Notifications', 'aria-live': 'polite' });
    document.body.append(container);
  }
  return container;
}

/** toast('Saved', 'success' | 'error' | 'warning' | 'info') */
export function toast(message, type = 'success', { duration = 4500 } = {}) {
  const box = el('div', { class: `toast toast-${type}`, role: type === 'error' ? 'alert' : 'status' });
  const close = el('button', { type: 'button', class: 'toast-close', 'aria-label': 'Dismiss', text: '×' });
  const remove = () => box.remove();
  close.addEventListener('click', remove);
  box.append(el('span', { class: 'toast-text', text: message }), close);
  ensureContainer().append(box);
  if (duration > 0) setTimeout(remove, duration);
  return box;
}

export const toastError = (message) => toast(message, 'error', { duration: 6500 });

/** Show the one-time message stored before a redirect (see session.setFlash). */
export function showFlash() {
  const flash = takeFlash();
  if (flash?.message) toast(flash.message, flash.type || 'info', { duration: 6500 });
}

/* ---------- inline messages ---------- */
export function showMessage(node, text, type = 'error') {
  if (!node) return;
  node.className = { error: 'error-box', success: 'success-box', info: 'info-box', warning: 'warn-box' }[type] || 'error-box';
  node.replaceChildren(document.createTextNode(text));
  node.hidden = false;
}

export function hideMessage(node) {
  if (node) { node.hidden = true; node.replaceChildren(); }
}

/* ---------- field-level errors ---------- */
function errorNode(form, name) {
  return form.querySelector(`[data-error-for="${name}"]`);
}

export function clearFieldErrors(form) {
  $$('.field-error', form).forEach((node) => { node.hidden = true; node.textContent = ''; });
  $$('.invalid', form).forEach((node) => { node.classList.remove('invalid'); node.removeAttribute('aria-invalid'); });
}

export function setFieldError(form, name, message) {
  const input = form.querySelector(`[name="${name}"], #${CSS.escape(name)}`);
  const holder = errorNode(form, name);
  if (input) { input.classList.add('invalid'); input.setAttribute('aria-invalid', 'true'); }
  if (holder) { holder.textContent = message; holder.hidden = false; }
}

/**
 * Show validation errors next to their inputs. `map` translates backend field names to input names,
 * e.g. { full_name: 'fullName' }. Returns the messages that could not be attached to a visible field.
 */
export function applyFieldErrors(form, errors, map = {}) {
  const leftovers = [];
  for (const [field, message] of Object.entries(errors || {})) {
    if (field === 'reason') continue;
    const name = map[field] || field;
    if (errorNode(form, name)) setFieldError(form, name, String(message));
    else leftovers.push(String(message));
  }
  const first = form.querySelector('.invalid');
  if (first) first.focus();
  return leftovers;
}

/** Clear an input's error as soon as the user edits it again. */
export function liveClear(form) {
  form.addEventListener('input', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement) || !target.name) return;
    target.classList.remove('invalid');
    target.removeAttribute('aria-invalid');
    const holder = errorNode(form, target.name);
    if (holder) { holder.hidden = true; holder.textContent = ''; }
  });
}

/* ---------- misc ---------- */
export function emptyState(title, text, action) {
  return el('div', { class: 'empty-state' },
    el('h3', { text: title }),
    text ? el('p', { class: 'gray', text }) : null,
    action || null);
}

export function errorState(message, onRetry) {
  const retry = el('button', { type: 'button', class: 'btn-outline', text: 'Try again' });
  if (onRetry) retry.addEventListener('click', onRetry);
  return el('div', { class: 'empty-state' }, el('h3', { text: 'Something went wrong' }), el('p', { class: 'gray', text: message }), onRetry ? retry : null);
}

/** Warn before leaving a page with unsaved edits. */
export function guardUnsaved(isDirty) {
  window.addEventListener('beforeunload', (event) => {
    if (isDirty()) { event.preventDefault(); event.returnValue = ''; }
  });
}

export { $ };
