import { api, setUnauthorizedHandler } from './api.js';
import { setCsrfToken, clearCsrfToken } from './csrf.js';
import { STORAGE_KEYS } from '../config.js';

/**
 * The browser never decides whether someone is logged in. Every page asks the backend (auth/me.php),
 * which reads the PHP session cookie. Nothing about the login state is kept in localStorage.
 */
let cached = null;

export async function getSession({ force = false } = {}) {
  if (cached && !force) return cached;
  cached = (async () => {
    try {
      const data = await api.get('auth/me.php', { noAuthRedirect: true });
      setCsrfToken(data.csrf_token);
      return { user: data.user, profile: data.profile || {}, expired: false, disabled: false };
    } catch (error) {
      if (error.status === 401) {
        return { user: null, profile: null, expired: /expired/i.test(error.message), disabled: false };
      }
      if (error.status === 403) {
        return { user: null, profile: null, expired: false, disabled: true };
      }
      cached = null; // network / server problem: allow a retry
      throw error;
    }
  })();
  return cached;
}

export function setSession(user, profile, csrfToken) {
  cached = Promise.resolve({ user, profile: profile || {}, expired: false, disabled: false });
  if (csrfToken) setCsrfToken(csrfToken);
}

export function clearSession() {
  cached = null;
  clearCsrfToken();
}

/** Remember a one-time message to show after the next page load (e.g. after a redirect). */
export function setFlash(message, type = 'info') {
  try { sessionStorage.setItem(STORAGE_KEYS.flash, JSON.stringify({ message, type })); } catch { /* ignore */ }
}

export function takeFlash() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEYS.flash);
    if (!raw) return null;
    sessionStorage.removeItem(STORAGE_KEYS.flash);
    return JSON.parse(raw);
  } catch { return null; }
}

// A protected API call answered 401 (idle timeout, logout in another tab, ...): go to the login page.
let redirecting = false;
setUnauthorizedHandler((message) => {
  if (redirecting) return;
  redirecting = true;
  clearSession();
  setFlash(/expired/i.test(message || '') ? 'Your session expired. Please sign in again.' : 'Please sign in to continue.', 'warning');
  const here = location.pathname.split('/').pop() + location.search;
  location.replace('login.html?next=' + encodeURIComponent(here));
});
