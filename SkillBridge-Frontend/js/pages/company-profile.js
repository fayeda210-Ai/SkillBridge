import { bootPage } from '../core/boot.js';
import { field, $ } from '../utils/dom.js';
import { companyService } from '../services/company.service.js';
import { setSession, getSession } from '../core/session.js';
import * as v from '../utils/validators.js';
import { withLoading, showLoading } from '../ui/loading.js';
import { showMessage, hideMessage, clearFieldErrors, setFieldError, applyFieldErrors, liveClear, toast, errorState, guardUnsaved } from '../ui/feedback.js';
import { badgeClass } from '../utils/format.js';

const session = await bootPage({ roles: ['Company'] });
const form = $('#companyForm');
const formError = $('#formError');
let dirty = false;
liveClear(form);
form.addEventListener('input', () => { dirty = true; });
guardUnsaved(() => dirty);

function paintHeader(profile) {
  $('#companyLetter').textContent = (profile.company_name || '?')[0].toUpperCase();
  $('#companyTitle').textContent = profile.company_name;
  const line = $('#approvalLine');
  line.replaceChildren();
  const badge = document.createElement('span');
  badge.className = badgeClass(profile.approval_status);
  badge.textContent = profile.approval_status === 'Approved' ? 'Approved' : profile.approval_status === 'Pending' ? 'Awaiting approval' : 'Rejected';
  line.append(badge);
}

async function load() {
  const state = $('#profileState');
  showLoading(state, 'Loading profile…');
  try {
    const profile = await companyService.getProfile();
    state.replaceChildren();
    field(form, 'company_name').value = profile.company_name || '';
    field(form, 'description').value = profile.description || '';
    field(form, 'website').value = profile.website || '';
    paintHeader(profile);
    $('#profileCard').hidden = false;
    dirty = false;
  } catch (error) {
    state.replaceChildren(errorState(error.message, load));
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  hideMessage(formError); clearFieldErrors(form);
  const values = { company_name: field(form, 'company_name').value.trim(), description: field(form, 'description').value.trim(), website: field(form, 'website').value.trim() };
  const problems = v.collect({
    company_name: () => v.length(values.company_name, { min: 2, max: 180, label: 'Company name' }),
    website: () => v.httpUrl(values.website),
    description: () => v.length(values.description, { max: 5000, label: 'Description', optional: true }),
  });
  if (Object.keys(problems).length) {
    Object.entries(problems).forEach(([f, m]) => setFieldError(form, f, m));
    form.querySelector('.invalid')?.focus();
    return;
  }
  await withLoading($('#saveCompanyBtn'), 'Saving…', async () => {
    try {
      await companyService.updateProfile(values);
      const fresh = await companyService.getProfile();
      paintHeader(fresh);
      const current = await getSession();
      setSession(current.user, { ...current.profile, display_name: fresh.company_name }, undefined);
      dirty = false;
      toast('Company profile saved.');
    } catch (error) {
      const rest = applyFieldErrors(form, error.errors || {});
      if (rest.length || !Object.keys(error.errors || {}).length) showMessage(formError, rest.join(' ') || error.message);
    }
  });
});
load();
