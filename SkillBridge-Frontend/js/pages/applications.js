import { bootPage } from '../core/boot.js';
import { $, el } from '../utils/dom.js';
import { applicationsService } from '../services/applications.service.js';
import { formatDate, formatScore, badgeClass } from '../utils/format.js';
import { tableLoading, tableMessage, withLoading } from '../ui/loading.js';
import { toast, toastError } from '../ui/feedback.js';
import { confirmDialog } from '../ui/modal.js';

await bootPage({ roles: ['Student'] });
const body = $('#applicationsBody');
const WITHDRAWABLE = new Set(['Applied', 'Under Review']);

function row(app) {
  const status = app.application_status || app.status;
  const action = el('td', {});
  if (WITHDRAWABLE.has(status)) {
    const button = el('button', { type: 'button', class: 'danger-link', text: 'Withdraw' });
    button.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: 'Withdraw application?', message: `Your application for "${app.title}" will be removed. You can apply again later if the job is still open.`, confirmLabel: 'Withdraw', danger: true });
      if (!ok) return;
      await withLoading(button, 'Withdrawing…', async () => {
        try { await applicationsService.withdraw(app.application_id); toast('Application withdrawn.', 'info'); await load(); }
        catch (error) { toastError(error.message); }
      });
    });
    action.append(button);
  } else action.append('—');

  return el('tr', {},
    el('td', {}, el('a', { href: `job-details.html?id=${app.job_id}`, text: app.title })),
    el('td', { text: app.company_name }),
    el('td', { text: formatDate(app.applied_at) }),
    el('td', {}, el('span', { class: badgeClass(status), text: status })),
    el('td', { class: 'match-text', text: formatScore(app.match?.score) }),
    action);
}

async function load() {
  tableLoading(body, 6);
  try {
    const apps = await applicationsService.mine();
    if (!apps.length) {
      body.replaceChildren(el('tr', {}, el('td', { class: 'empty-cell', colspan: 6 }, "You haven't applied to any jobs yet. ", el('a', { href: 'jobs.html', text: 'Browse jobs' }))));
      return;
    }
    body.replaceChildren(...apps.map(row));
  } catch (error) {
    tableMessage(body, 6, error.message);
  }
}
load();
