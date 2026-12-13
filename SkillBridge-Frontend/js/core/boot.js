import { el, $ } from '../utils/dom.js';
import { getSession } from './session.js';
import { enforceAccess } from './auth-guard.js';
import { renderChrome } from '../ui/navbar.js';
import { showFlash } from '../ui/feedback.js';
import { initPasswordToggles } from '../ui/password-toggle.js';

function fatal(message) {
  document.body.classList.add('auth-ready');
  document.body.replaceChildren(el('div', { class: 'auth-page' }, el('div', { class: 'auth-card' },
    el('h1', { text: 'Cannot reach SkillBridge' }),
    el('p', { class: 'gray auth-sub', text: message }),
    el('button', { type: 'button', class: 'btn auth-btn', text: 'Try again', onClick: () => location.reload() }))));
}

function approvalBanner(session) {
  if (session.user?.role !== 'Company') return;
  const status = session.profile?.approval_status;
  const main = $('.main');
  if (!main || !status || status === 'Approved') return;
  const rejected = status === 'Rejected';
  main.prepend(el('div', { class: `banner${rejected ? ' banner-danger' : ''}`, role: 'status' },
    rejected
      ? 'Your company registration was rejected by an administrator. You cannot publish jobs. Please contact support.'
      : 'Your company is awaiting admin approval. You can edit your profile and prepare jobs, but publishing is disabled until an administrator approves your company.'));
}

/**
 * Every page script starts with:  const session = await bootPage({ roles: ['Student'] })
 *  - asks the backend who is logged in (PHP session cookie)
 *  - applies the page's access rules (redirects when not allowed)
 *  - renders the role-aware navbar / sidebar / footer, theme toggle, flash messages
 * Resolves with { user, profile } or never resolves further when a redirect was started.
 */
export async function bootPage({ roles = null, guestOnly = false, layout = 'public' } = {}) {
  let session;
  try {
    session = await getSession();
  } catch {
    fatal('The server did not answer. Check that Apache and MySQL are running, then try again.');
    return new Promise(() => {});
  }
  if (!enforceAccess(session, { roles, guestOnly })) return new Promise(() => {});

  renderChrome(session, { layout });
  approvalBanner(session);
  initPasswordToggles();
  showFlash();
  document.body.classList.add('auth-ready');
  return session;
}
