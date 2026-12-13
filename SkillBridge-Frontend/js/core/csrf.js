import { API_BASE } from '../config.js';

/**
 * CSRF token handling. The backend ties the token to the PHP session and expects it in the
 * X-CSRF-Token header on every POST / PUT / PATCH / DELETE (login and register included).
 */
let token = null;
let inflight = null;

export function setCsrfToken(value) {
  token = typeof value === 'string' && value !== '' ? value : null;
}

export function clearCsrfToken() {
  token = null;
}

export async function getCsrfToken({ force = false } = {}) {
  if (token && !force) return token;
  if (!inflight) {
    inflight = fetch(API_BASE + 'auth/csrf.php', { credentials: 'include', headers: { Accept: 'application/json' } })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok || !body?.data?.csrf_token) throw new Error('csrf');
        token = body.data.csrf_token;
        return token;
      })
      .finally(() => { inflight = null; });
  }
  return inflight;
}
