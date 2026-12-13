import { el } from '../utils/dom.js';
import { icons } from './icons.js';

/**
 * Adds an eye button inside every <input type="password" data-toggle-password>.
 * The input element is the same node the whole time, so its value is never cleared while toggling.
 */
export function initPasswordToggles(root = document) {
  root.querySelectorAll('input[data-toggle-password]').forEach((input) => {
    if (input.dataset.toggleReady) return;
    input.dataset.toggleReady = '1';

    const wrapper = el('div', { class: 'password-field' });
    input.parentNode.insertBefore(wrapper, input);
    wrapper.append(input);

    const button = el('button', { type: 'button', class: 'password-toggle', 'aria-label': 'Show password', 'aria-pressed': 'false' }, icons.eye());
    wrapper.append(button);

    button.addEventListener('click', () => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      button.replaceChildren(show ? icons.eyeOff() : icons.eye());
      button.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      button.setAttribute('aria-pressed', String(show));
      input.focus({ preventScroll: true });
    });
  });
}
