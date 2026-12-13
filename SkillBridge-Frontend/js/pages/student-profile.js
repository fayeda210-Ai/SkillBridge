import { bootPage } from '../core/boot.js';
import { field, $, el } from '../utils/dom.js';
import { studentService } from '../services/student.service.js';
import { metaService } from '../services/meta.service.js';
import { profileCompletion } from '../utils/profile.js';
import { formatBytes, formatDate } from '../utils/format.js';
import { cvFile, length } from '../utils/validators.js';
import { withLoading, showLoading } from '../ui/loading.js';
import { openModal, confirmDialog } from '../ui/modal.js';
import { toast, toastError, errorState, guardUnsaved } from '../ui/feedback.js';

const session = await bootPage({ roles: ['Student'] });
const studentId = session.user.id;

let server = null;                  // what the database holds
let draft = null;                   // what is on screen (edits are staged until "Save Profile")
let allSkills = null;

const snapshot = (p) => JSON.stringify({ n: p.full_name || '', u: p.university || '', m: p.major || '', b: p.bio || '', s: [...p.skillIds].sort((a, b) => a - b) });
const toDraft = (p) => ({ full_name: p.full_name, university: p.university || '', major: p.major || '', bio: p.bio || '', skillIds: new Set(p.skills.map((s) => s.id)), skillNames: new Map(p.skills.map((s) => [s.id, s.name])) });
const isDirty = () => !!draft && snapshot(draft) !== snapshot(toDraft(server));
guardUnsaved(isDirty);

function paint() {
  $('#studentName').textContent = draft.full_name;
  $('#studentUniversity').textContent = draft.university || 'University not set';
  $('#studentMajor').textContent = draft.major || 'Major not set';
  const about = $('#aboutText');
  about.textContent = draft.bio || 'Tell companies about yourself — use "Edit Profile" to add a short bio.';

  const names = [...draft.skillIds].map((id) => draft.skillNames.get(id)).filter(Boolean).sort((a, b) => a.localeCompare(b));
  $('#skillsList').replaceChildren(...(names.length ? names.map((n) => el('span', { class: 'tag', text: n })) : [el('p', { class: 'gray', text: 'No skills selected yet.' })]));

  const { percent, missing } = profileCompletion({ ...draft, skills: [...draft.skillIds], cv_original_name: server.cv_original_name });
  $('#completionText').textContent = `${percent}%`;
  $('#completionBar').style.width = `${percent}%`;
  $('#completionTrack').setAttribute('aria-valuenow', String(percent));
  $('#completionHint').textContent = missing.length ? `Still missing: ${missing.join(', ')}.` : 'Your profile is complete.';

  paintCv();
  const dirty = isDirty();
  $('#saveProfileBtn').disabled = !dirty;
  $('#unsavedNote').hidden = !dirty;
}

function paintCv() {
  const has = !!server.cv_original_name;
  $('#cvInfo').textContent = has
    ? `${server.cv_original_name} · ${formatBytes(server.cv_size_bytes)} · uploaded ${formatDate(server.cv_uploaded_at)}`
    : 'No CV uploaded yet.';
  $('#cvDownloadBtn').hidden = !has;
  $('#cvDeleteBtn').hidden = !has;
}

/* ---------- edit profile (staged) ---------- */
$('#editProfileBtn').addEventListener('click', () => {
  const formRow = (label, name, value, extra = {}) => [
    el('label', { for: `m-${name}`, text: label }),
    extra.tag === 'textarea'
      ? el('textarea', { id: `m-${name}`, name, maxlength: extra.max, text: value })
      : el('input', { type: 'text', id: `m-${name}`, name, value, maxlength: extra.max }),
    el('p', { class: 'field-error', 'data-error-for': name, hidden: true }),
  ];
  const form = el('form', { novalidate: true, onSubmit: (e) => e.preventDefault() },
    ...formRow('Full name', 'full_name', draft.full_name, { max: 120 }),
    ...formRow('University', 'university', draft.university, { max: 160 }),
    ...formRow('Major', 'major', draft.major, { max: 160 }),
    ...formRow('About me', 'bio', draft.bio, { tag: 'textarea', max: 5000 }));
  openModal({
    title: 'Edit Profile', body: form, wide: true,
    actions: [
      { label: 'Cancel', variant: 'outline' },
      { label: 'Apply', onClick: () => {
        const problem = length(field(form, 'full_name').value, { min: 2, max: 120, label: 'Full name' });
        const holder = form.querySelector('[data-error-for="full_name"]');
        holder.hidden = !problem; holder.textContent = problem;
        if (problem) return false;
        Object.assign(draft, { full_name: field(form, 'full_name').value.trim(), university: field(form, 'university').value.trim(), major: field(form, 'major').value.trim(), bio: field(form, 'bio').value.trim() });
        paint();
        return true;
      } },
    ],
  });
});

/* ---------- edit skills (staged) ---------- */
$('#editSkillsBtn').addEventListener('click', async () => {
  try { allSkills = allSkills || await metaService.skills(); } catch (error) { return toastError(error.message); }
  const chosen = new Set(draft.skillIds);
  const grid = el('div', { class: 'chip-grid' });
  allSkills.forEach((skill) => {
    const chip = el('button', { type: 'button', class: 'skill-chip', 'aria-pressed': String(chosen.has(skill.id)), text: skill.name });
    chip.addEventListener('click', () => {
      if (chosen.has(skill.id)) chosen.delete(skill.id); else chosen.add(skill.id);
      chip.setAttribute('aria-pressed', String(chosen.has(skill.id)));
    });
    grid.append(chip);
  });
  openModal({
    title: 'Edit Skills', wide: true,
    body: el('div', {}, el('p', { text: 'Select the skills you have. They are used to calculate your match score for every job.' }), grid),
    actions: [
      { label: 'Cancel', variant: 'outline' },
      { label: 'Apply', onClick: () => {
        draft.skillIds = chosen;
        allSkills.forEach((s) => draft.skillNames.set(s.id, s.name));
        paint();
      } },
    ],
  });
});

/* ---------- save ---------- */
$('#saveProfileBtn').addEventListener('click', (event) => withLoading(event.currentTarget, 'Saving…', async () => {
  try {
    await studentService.updateProfile({ full_name: draft.full_name, university: draft.university, major: draft.major, bio: draft.bio, skills: [...draft.skillIds] });
    const cv = { cv_original_name: server.cv_original_name, cv_size_bytes: server.cv_size_bytes, cv_uploaded_at: server.cv_uploaded_at };
    server = { ...(await studentService.getProfile()), ...cv };
    draft = toDraft(server);
    paint();
    toast('Profile saved.');
  } catch (error) {
    const first = Object.values(error.errors || {})[0];
    toastError(first ? String(first) : error.message);
  }
}).then(() => paint()));   // withLoading re-enables the button when it ends: recompute its real state

/* ---------- CV ---------- */
const cvInput = $('#cvFile');
const cvError = $('#cvError');
cvInput.addEventListener('change', async () => {
  cvError.hidden = true;
  const file = cvInput.files[0];
  if (!file) return;
  const problem = cvFile(file);
  if (problem) { cvError.textContent = problem; cvError.hidden = false; cvInput.value = ''; return; }
  cvInput.disabled = true;
  $('#cvInfo').replaceChildren(el('span', { class: 'spinner', 'aria-hidden': 'true' }), 'Uploading…');
  try {
    await studentService.uploadCv(file);
    const fresh = await studentService.getProfile();
    Object.assign(server, { cv_original_name: fresh.cv_original_name, cv_size_bytes: fresh.cv_size_bytes, cv_uploaded_at: fresh.cv_uploaded_at });
    toast('CV uploaded.');
  } catch (error) {
    cvError.textContent = error.errors?.cv || error.message; cvError.hidden = false;
  } finally {
    cvInput.disabled = false; cvInput.value = ''; paint();
  }
});

$('#cvDownloadBtn').addEventListener('click', (event) => withLoading(event.currentTarget, 'Downloading…', async () => {
  try { await studentService.downloadCv(studentId, server.cv_original_name || 'cv'); } catch (error) { toastError(error.message); }
}));

$('#cvDeleteBtn').addEventListener('click', async (event) => {
  const ok = await confirmDialog({ title: 'Delete CV?', message: 'Your uploaded CV will be permanently removed.', confirmLabel: 'Delete', danger: true });
  if (!ok) return;
  await withLoading(event.currentTarget, 'Deleting…', async () => {
    try {
      await studentService.deleteCv();
      Object.assign(server, { cv_original_name: null, cv_size_bytes: null, cv_uploaded_at: null });
      paint(); toast('CV deleted.', 'info');
    } catch (error) { toastError(error.message); }
  });
});

/* ---------- load ---------- */
async function load() {
  const state = $('#profileState');
  showLoading(state, 'Loading profile…');
  try {
    server = await studentService.getProfile();
    draft = toDraft(server);
    state.replaceChildren();
    $('#profileGrid').hidden = false;
    $('#saveRow').hidden = false;
    paint();
  } catch (error) {
    state.replaceChildren(errorState(error.message, load));
  }
}
load();
