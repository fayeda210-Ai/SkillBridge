import { bootPage } from '../core/boot.js';
import { $, el } from '../utils/dom.js';
import { adminService } from '../services/admin.service.js';
import { formatDate, badgeClass } from '../utils/format.js';
import { tableLoading, tableMessage, withDisabled } from '../ui/loading.js';
import { toast, toastError } from '../ui/feedback.js';
import { confirmDialog } from '../ui/modal.js';

await bootPage({ roles: ['Admin'] });
const body = $('#companiesBody');
const filter = $('#approvalFilter');
const params = new URLSearchParams(location.search).get('status');
if (['Pending', 'Approved', 'Rejected'].includes(params)) filter.value = params;

async function change(company, next, button, others) {
  if (next === 'Rejected') {
    const ok = await confirmDialog({ title: company.approval_status === 'Approved' ? 'Revoke approval?' : 'Reject company?',
      message: `${company.company_name} will not be able to publish jobs${company.approval_status === 'Approved' ? ', and its published jobs will disappear from the public list' : ''}.`,
      confirmLabel: company.approval_status === 'Approved' ? 'Revoke' : 'Reject', danger: true });
    if (!ok) return;
  }
  await withDisabled([button, ...others], async () => {
    try {
      await adminService.setCompanyStatus(company.company_id, next);
      toast(next === 'Approved' ? `${company.company_name} approved.` : `${company.company_name} ${company.approval_status === 'Approved' ? 'approval revoked' : 'rejected'}.`);
      await load();
    } catch (error) { toastError(error.message); }
  });
}

function actions(company) {
  const wrap = el('div', { class: 'table-actions' });
  const approve = el('button', { type: 'button', class: 'btn btn-sm', text: 'Approve' });
  const reject = el('button', { type: 'button', class: 'danger-link', text: company.approval_status === 'Approved' ? 'Revoke' : 'Reject' });
  approve.addEventListener('click', () => change(company, 'Approved', approve, [reject]));
  reject.addEventListener('click', () => change(company, 'Rejected', reject, [approve]));
  if (company.approval_status !== 'Approved') wrap.append(approve);
  if (company.approval_status !== 'Rejected') wrap.append(reject);
  return wrap;
}

function row(c) {
  return el('tr', {},
    el('td', { text: c.company_name }),
    el('td', { text: c.email }),
    el('td', {}, c.website ? el('a', { href: c.website, target: '_blank', rel: 'noopener noreferrer', text: c.website }) : '—'),
    el('td', {}, el('span', { class: badgeClass(c.approval_status), text: c.approval_status }), c.account_status === 'Disabled' ? el('span', { class: 'gray small-note', text: ' · account disabled' }) : null),
    el('td', { text: formatDate(c.created_at) }),
    el('td', {}, actions(c)));
}

async function load() {
  tableLoading(body, 6);
  try {
    const companies = await adminService.companies(filter.value);
    if (!companies.length) { tableMessage(body, 6, filter.value === 'Pending' ? 'No companies are waiting for approval.' : `No ${filter.value.toLowerCase()} companies.`); return; }
    body.replaceChildren(...companies.map(row));
  } catch (error) { tableMessage(body, 6, error.message); }
}
filter.addEventListener('change', load);
load();
