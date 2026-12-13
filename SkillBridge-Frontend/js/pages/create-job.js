import { bootPage } from '../core/boot.js';
import { field, $, el } from '../utils/dom.js';
import { jobsService } from '../services/jobs.service.js';
import { metaService } from '../services/meta.service.js';
import { todayISO } from '../utils/format.js';
import * as v from '../utils/validators.js';
import { withLoading, showLoading } from '../ui/loading.js';
import { showMessage, hideMessage, clearFieldErrors, setFieldError, applyFieldErrors, liveClear, toast, toastError, errorState, guardUnsaved } from '../ui/feedback.js';
import { setFlash } from '../core/session.js';

const session = await bootPage({ roles: ['Company'] });
const approved = session.profile?.approval_status === 'Approved';
const editId = parseInt(new URLSearchParams(location.search).get('id') || '', 10) || null;
const form = $('#createJobForm');
const formError = $('#formError');
const rowsBox = $('#skillRows');
const select = $('#skillSelect');
const total = $('#totalWeight');
liveClear(form);

let allSkills = [];
let existingStatus = null;
let selected = [];          // [{ id, name, weight }]
let dirty = false;
let saved = false;
guardUnsaved(() => dirty && !saved);
form.addEventListener('input', () => { dirty = true; });

/* ---------- skills editor ---------- */
const sum = () => selected.reduce((n, s) => n + (Number(s.weight) || 0), 0);

function renderSkills() {
  rowsBox.replaceChildren(...selected.map((skill) => {
    const fill = el('div', { class: 'progress-fill', style: { width: `${Math.min(100, Math.max(0, skill.weight))}%` } });
    const input = el('input', { type: 'number', min: 1, max: 100, step: 1, value: skill.weight, 'aria-label': `Weight for ${skill.name}` });
    input.addEventListener('input', () => {
      skill.weight = parseInt(input.value, 10) || 0;
      fill.style.width = `${Math.min(100, Math.max(0, skill.weight))}%`;
      dirty = true; paintTotal();
    });
    const remove = el('button', { type: 'button', class: 'remove-skill', 'aria-label': `Remove ${skill.name}`, text: '×' });
    remove.addEventListener('click', () => { selected = selected.filter((s) => s.id !== skill.id); dirty = true; renderSkills(); });
    return el('div', { class: 'skill-row' }, el('span', { class: 'skill-name', text: skill.name }), el('div', { class: 'progress-bar' }, fill), input, el('span', { class: 'skill-percent', text: '%' }), remove);
  }));
  // the dropdown only offers skills that are not chosen yet
  const chosen = new Set(selected.map((s) => s.id));
  select.replaceChildren(el('option', { value: '', text: 'Choose a skill…' }), ...allSkills.filter((s) => !chosen.has(s.id)).map((s) => el('option', { value: s.id, text: s.name })));
  paintTotal();
}

function paintTotal() {
  const t = sum();
  total.textContent = `Total weight: ${t}%${t === 100 ? ' ✔' : t < 100 ? ` — ${100 - t}% left to assign` : ` — ${t - 100}% over`}`;
  total.className = `total-weight ${t === 100 ? 'ok' : 'bad'}`;
}

$('#addSkillBtn').addEventListener('click', () => {
  const id = parseInt(select.value, 10);
  if (!id) return;
  const skill = allSkills.find((s) => s.id === id);
  selected.push({ id, name: skill.name, weight: Math.max(1, 100 - sum()) });
  dirty = true; renderSkills();
});

$('#splitEvenBtn').addEventListener('click', () => {
  if (!selected.length) return;
  const base = Math.floor(100 / selected.length);
  selected.forEach((s, i) => { s.weight = base + (i === 0 ? 100 - base * selected.length : 0); });
  dirty = true; renderSkills();
});

/* ---------- submit ---------- */
function collectPayload() {
  clearFieldErrors(form); hideMessage(formError);
  const values = {
    title: field(form, 'title').value.trim(), description: field(form, 'description').value.trim(), job_type: field(form, 'job_type').value,
    location: field(form, 'location').value.trim(), deadline: field(form, 'deadline').value,
  };
  const problems = v.collect({
    title: () => v.length(values.title, { min: 3, max: 180, label: 'Job title' }),
    description: () => v.length(values.description, { min: 20, label: 'Description' }),
    job_type: () => v.required(values.job_type, 'Job type'),
    location: () => v.length(values.location, { max: 180, label: 'Location', optional: true }),
    deadline: () => (!values.deadline ? 'Deadline is required.' : (!editId && values.deadline < todayISO() ? 'Deadline cannot be in the past.' : '')),
    skills: () => (!selected.length ? 'Add at least one skill.' : sum() !== 100 ? `Skill weights must add up to 100% (now ${sum()}%).` : selected.some((s) => s.weight < 1) ? 'Every weight must be at least 1%.' : ''),
  });
  if (Object.keys(problems).length) {
    Object.entries(problems).forEach(([f, m]) => setFieldError(form, f, m));
    form.querySelector('.invalid')?.focus();
    return null;
  }
  return { ...values, location: values.location || null, skills: selected.map((s) => ({ skill_id: s.id, weight: s.weight })) };
}

async function submit(button, publish) {
  const payload = collectPayload();
  if (!payload) return;
  await withLoading(button, publish ? 'Publishing…' : 'Saving…', async () => {
    try {
      let jobId = editId;
      if (editId) {
        await jobsService.update({ job_id: editId, ...payload });
      } else {
        jobId = (await jobsService.create(payload)).job_id;       // created as "Closed" (draft) by the backend
      }
      let message = editId ? 'Job updated.' : 'Job saved as a draft (Closed).';
      let type = 'success';
      if (publish && existingStatus !== 'Published') {
        try {
          await jobsService.setStatus(jobId, 'Published');
          message = editId ? 'Job updated and published.' : 'Job published.';
        } catch (error) {
          message += ` It could not be published: ${error.message}`;
          type = 'warning';
        }
      }
      saved = true;
      setFlash(message, type);
      location.href = 'my-jobs.html';
    } catch (error) {
      const rest = applyFieldErrors(form, error.errors || {});
      if (rest.length || !Object.keys(error.errors || {}).length) showMessage(formError, rest.join(' ') || error.message);
    }
  });
  lockPublishIfNeeded();   // withLoading re-enables buttons when it ends
}

function lockPublishIfNeeded() {
  if (!approved && !(editId && existingStatus === 'Published')) $('#publishBtn').disabled = true;
}

form.addEventListener('submit', (e) => { e.preventDefault(); if (!$('#publishBtn').disabled) submit($('#publishBtn'), true); });
$('#draftBtn').addEventListener('click', (e) => submit(e.currentTarget, false));

/* ---------- load ---------- */
async function init() {
  const state = $('#formState');
  showLoading(state, 'Loading…');
  try {
    const [meta, skills] = await Promise.all([metaService.get(), metaService.skills()]);
    allSkills = skills;
    $('#jobType').replaceChildren(...meta.job_types.map((t) => el('option', { value: t, text: t })));
    field(form, 'deadline').min = todayISO();

    if (editId) {
      const job = await jobsService.get(editId);
      existingStatus = job.status;
      $('#pageTitle').textContent = 'Edit Job';
      $('#pageSub').textContent = 'Update the role and required skills';
      document.title = 'Edit Job';
      field(form, 'title').value = job.title; field(form, 'description').value = job.description; field(form, 'location').value = job.location || '';
      if (!meta.job_types.includes(job.job_type) && job.job_type) $('#jobType').append(el('option', { value: job.job_type, text: job.job_type }));
      field(form, 'job_type').value = job.job_type || meta.job_types[0];
      field(form, 'deadline').value = job.deadline || '';
      selected = (job.skills || []).map((s) => ({ id: s.id, name: s.name, weight: s.weight }));
      $('#publishBtn').textContent = job.status === 'Published' ? 'Save Changes' : 'Save & Publish';
      $('#draftBtn').hidden = job.status === 'Published';
    }
    if (!approved) {
      $('#publishBtn').disabled = true;
      $('#publishBtn').title = 'Your company must be approved before publishing';
      $('#draftBtn').textContent = editId ? 'Save Changes' : 'Save as Draft';
      if (editId && existingStatus === 'Published') { $('#publishBtn').disabled = false; }
    }
    state.replaceChildren();
    $('#formCard').hidden = false;
    renderSkills();
    dirty = false;
  } catch (error) {
    $('#formCard').hidden = true;
    state.replaceChildren(errorState(error.status === 404 ? 'This job could not be found (or it is not yours).' : error.message, error.status === 404 ? null : init));
  }
}
init();
