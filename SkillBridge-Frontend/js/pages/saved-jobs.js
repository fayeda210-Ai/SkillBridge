import { bootPage } from '../core/boot.js';
import { $, el } from '../utils/dom.js';
import { savedJobsService } from '../services/saved-jobs.service.js';
import { formatScore, joinMeta } from '../utils/format.js';
import { showSkeleton, withLoading } from '../ui/loading.js';
import { emptyState, errorState, toast, toastError } from '../ui/feedback.js';

await bootPage({ roles: ['Student'] });
const box = $('#savedJobsList');

function row(job) {
  const url = `job-details.html?id=${job.id}`;
  const node = el('div', { class: 'job-row' },
    el('div', { class: 'job-letter', 'aria-hidden': 'true', text: (job.company_name || '?')[0].toUpperCase() }),
    el('div', { class: 'job-info' },
      el('h3', {}, el('a', { href: url, text: job.title })),
      el('p', { class: 'gray', text: joinMeta(job.company_name, job.location, job.job_type) }),
      ...(job.skills || []).slice(0, 6).map((s) => el('span', { class: 'tag', text: s.name })),
      job.is_available ? null : el('p', { class: 'warn-box', style: { marginTop: '8px', marginBottom: '0' }, text: 'This job is no longer open for applications.' })));
  const remove = el('button', { type: 'button', class: 'btn remove-btn', 'aria-label': `Remove ${job.title} from saved jobs`, text: 'Remove' });
  remove.addEventListener('click', () => withLoading(remove, 'Removing…', async () => {
    try {
      await savedJobsService.remove(job.id);
      node.remove();
      toast('Removed from saved jobs.', 'info');
      if (!box.children.length) showEmpty();
    } catch (error) {
      if (error.status === 404) { node.remove(); if (!box.children.length) showEmpty(); } else toastError(error.message);
    }
  }));
  node.append(el('div', { class: 'job-action' },
    job.is_available ? el('p', { class: 'match', text: `${formatScore(job.match_score)} Match` }) : null,
    el('div', { class: 'job-action-row' }, el('a', { href: url, class: 'btn-outline btn-sm', text: 'View' }), remove)));
  return node;
}

function showEmpty() {
  box.replaceChildren(emptyState('No saved jobs yet', 'Tap the bookmark on any job to keep it here for later.', el('a', { href: 'jobs.html', class: 'btn', text: 'Browse jobs' })));
}

async function load() {
  showSkeleton(box, 3);
  try {
    const jobs = await savedJobsService.list();
    if (!jobs.length) return showEmpty();
    box.replaceChildren(...jobs.map(row));
  } catch (error) {
    box.replaceChildren(errorState(error.message, load));
  }
}
load();
