import { PAGE_ACCESS, ROLE_HOME } from '../config.js';
import { setFlash } from './session.js';

export function currentPage() {
  const name = location.pathname.split('/').pop();
  return name === '' ? 'index.html' : name;
}

export function roleHome(role) {
  return ROLE_HOME[role] || 'index.html';
}

/** May this role open that page? (public pages: everyone) */
export function canAccess(role, page) {
  const rule = PAGE_ACCESS[page];
  if (rule === undefined) return false;   // unknown page
  if (rule === null) return true;
  return !!role && rule.includes(role);
}

/**
 * Only same-site page names are accepted as a post-login destination (prevents open redirects).
 * Returns e.g. "job-details.html?id=4" or '' when the value is not acceptable.
 */
export function safeNext(value) {
  if (typeof value !== 'string') return '';
  const match = /^([a-z0-9-]+\.html)(\?[A-Za-z0-9=&_%.-]*)?$/.exec(value);
  if (!match || !(match[1] in PAGE_ACCESS)) return '';
  return value;
}

/**
 * Applies the access rules of the current page. Returns true when the page may render;
 * otherwise a redirect has been started and the caller must stop.
 */
export function enforceAccess(session, { roles = null, guestOnly = false } = {}) {
  const user = session.user;

  if (guestOnly && user) {
    location.replace(roleHome(user.role));
    return false;
  }
  if (roles && roles.length) {
    if (!user) {
      const here = currentPage() + location.search;
      if (session.expired) setFlash('Your session expired. Please sign in again.', 'warning');
      else if (session.disabled) setFlash('Your account has been disabled. Please contact support.', 'error');
      else setFlash('Please sign in to continue.', 'info');
      location.replace('login.html?next=' + encodeURIComponent(here));
      return false;
    }
    if (!roles.includes(user.role)) {
      setFlash('That page is not available for your account type.', 'warning');
      location.replace(roleHome(user.role));
      return false;
    }
  }
  return true;
}
