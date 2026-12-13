import { el } from '../utils/dom.js';
import { formatScore, joinMeta } from '../utils/format.js';
import { savedJobsService } from '../services/saved-jobs.service.js';
import { setFlash } from '../core/session.js';
import { currentPage } from '../core/auth-guard.js';
import { toast, toastError } from './feedback.js';
import { icons } from './icons.js';

/** Redirect a guest to the login page and come back to the current page afterwards. */
export function goToLogin(message = 'Please sign in to continue.') {
  setFlash(message, 'info');
  location.href = 'login.html?next=' + encodeURIComponent(currentPage() + location.search);
}

/**
 * Bookmark toggle button. Guests are sent to login; students save / remove through the API;
 * `savedIds` (a Set) is updated so every card on the page stays in sync.
 */
export function createBookmarkButton(jobId, { session, savedIds, onChange }) {
  const button = el('button', { type: 'button', class: 'icon-btn', 'aria-pressed': 'false' });
  const paint = () => {
    const saved = savedIds.has(jobId);
    button.replaceChildren(saved ? icons.bookmarkFilled() : icons.bookmark());
    button.classList.toggle('is-on', saved);
    button.setAttribute('aria-pressed', String(saved));
    button.setAttribute('aria-label', saved ? 'Remove from saved jobs' : 'Save job');
    button.title = saved ? 'Remove from saved jobs' : 'Save job';
  };
  paint();

  button.addEventListener('click', async () => {
    if (!session.user) return goToLogin('Sign in as a student to save jobs.');
    if (button.disabled) return;
    button.disabled = true;
    try {
      if (savedIds.has(jobId)) {
        await savedJobsService.remove(jobId);
        savedIds.delete(jobId);
        toast('Removed from saved jobs.', 'info');
      } else {
        await savedJobsService.save(jobId);
        savedIds.add(jobId);
        toast('Job saved.');
      }
      paint();
      if (onChange) onChange(jobId, savedIds.has(jobId));
    } catch (error) {
      if (error.status === 409) { savedIds.add(jobId); paint(); }       // already saved elsewhere: just sync the icon
      else if (error.status === 404 && savedIds.has(jobId)) { savedIds.delete(jobId); paint(); }
      else toastError(error.message);
    } finally {
      button.disabled = false;
    }
  });
  return button;
}

/** Can this viewer bookmark jobs? (guests are invited to sign in, students can; companies/admins cannot) */
export const canBookmark = (session) => !session.user || session.user.role === 'Student';

/**
 * One job row (same markup/classes as the original design).
 * options: { session, savedIds, showMatch, showBookmark, badge, extra }
 */
export function renderJobRow(job, { session, savedIds = new Set(), showBookmark = true, badge = null, action = null } = {}) {
  const url = `job-details.html?id=${encodeURIComponent(job.id)}`;
  const skills = (job.skills || []).slice(0, 6).map((s) => el('span', { class: 'tag', text: s.name }));
  const info = el('div', { class: 'job-info' },
    el('h3', {}, el('a', { href: url, text: job.title })),
    el('p', { class: 'gray', text: joinMeta(job.company_name, job.location, job.job_type) }),
    ...skills);

  const row = el('div', { class: 'job-row' }, el('div', { class: 'job-letter', 'aria-hidden': 'true', text: (job.company_name || job.title || '?').trim()[0]?.toUpperCase() || '?' }), info);

  if (badge) {
    row.append(el('span', { class: 'badge-green', text: badge }));
    return row;
  }

  const right = el('div', { class: 'job-action' });
  const isStudent = session?.user?.role === 'Student';
  if (isStudent && typeof job.match_score === 'number') {
    right.append(el('p', { class: 'match', text: `${formatScore(job.match_score)} Match` }));
  }
  const buttons = el('div', { class: 'job-action-row' }, action || el('a', { href: url, class: 'btn', text: 'View Details' }));
  if (showBookmark && canBookmark(session)) buttons.append(createBookmarkButton(job.id, { session, savedIds }));
  right.append(buttons);
  row.append(right);
  return row;
}
