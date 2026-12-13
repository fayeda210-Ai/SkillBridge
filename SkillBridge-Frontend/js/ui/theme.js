import { STORAGE_KEYS } from '../config.js';
import { el } from '../utils/dom.js';
import { icons } from './icons.js';

export function getTheme() {
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

export function setTheme(theme, { animate = true } = {}) {
  const root = document.documentElement;
  if (animate) {
    root.classList.add('theme-transition');
    setTimeout(() => root.classList.remove('theme-transition'), 400);
  }
  root.setAttribute('data-theme', theme);
  try { localStorage.setItem(STORAGE_KEYS.theme, theme); } catch { /* storage blocked: theme still applies for this page */ }
  document.querySelectorAll('[data-theme-toggle]').forEach(refreshButton);
}

export const toggleTheme = () => setTheme(getTheme() === 'dark' ? 'light' : 'dark');

function refreshButton(button) {
  const dark = getTheme() === 'dark';
  // the icon shows the mode you would switch TO
  button.replaceChildren(dark ? icons.sun() : icons.moon());
  button.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  button.setAttribute('title', dark ? 'Light mode' : 'Dark mode');
  button.setAttribute('aria-pressed', String(!dark));
}

/** Creates a theme toggle button (used by navbar, sidebar and auth pages). */
export function createThemeToggle(extraClass = '') {
  const button = el('button', { type: 'button', class: `icon-btn ${extraClass}`.trim(), 'data-theme-toggle': '' });
  refreshButton(button);
  button.addEventListener('click', toggleTheme);
  return button;
}
