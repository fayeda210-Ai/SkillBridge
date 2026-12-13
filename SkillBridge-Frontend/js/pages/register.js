import { bootPage } from '../core/boot.js';
import { field, $ } from '../utils/dom.js';
import { authService } from '../services/auth.service.js';
import { withLoading } from '../ui/loading.js';
import { showMessage, hideMessage, clearFieldErrors, setFieldError, applyFieldErrors, liveClear } from '../ui/feedback.js';
import * as v from '../utils/validators.js';

await bootPage({ guestOnly: true, layout: 'auth' });

const form = $('#registerForm');
const errorBox = $('#errorMsg');
const okBox = $('#successMsg');
liveClear(form);

const accountType = () => form.querySelector('input[name="accountType"]:checked')?.value || 'student';   // 'student' | 'company'
const roleName = () => (accountType() === 'company' ? 'Company' : 'Student');

function syncLabels() {
  const company = accountType() === 'company';
  $('#nameLabel').textContent = company ? 'Company Name' : 'Full Name';
  field(form, 'fullName').placeholder = company ? 'Acme Inc.' : 'John Doe';
  field(form, 'fullName').autocomplete = company ? 'organization' : 'name';
}
form.querySelectorAll('input[name="accountType"]').forEach((r) => r.addEventListener('change', syncLabels));

const wanted = (new URLSearchParams(location.search).get('role') || '').toLowerCase();
if (wanted === 'student' || wanted === 'company') form.querySelector(`input[name="accountType"][value="${wanted}"]`).checked = true;
syncLabels();

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  hideMessage(errorBox); hideMessage(okBox); clearFieldErrors(form);

  const name = field(form, 'fullName').value.trim();
  const email = field(form, 'email').value.trim();
  const password = field(form, 'password').value;
  const label = roleName() === 'Company' ? 'Company name' : 'Full name';
  const problems = v.collect({
    fullName: () => v.length(name, { min: 2, max: roleName() === 'Company' ? 180 : 120, label }),
    email: () => v.email(email),
    password: () => v.password(password),
  });
  if (Object.keys(problems).length) {
    Object.entries(problems).forEach(([field, message]) => setFieldError(form, field, message));
    form.querySelector('.invalid')?.focus();
    return;
  }

  const payload = { email, password, role: roleName(), ...(roleName() === 'Company' ? { company_name: name } : { full_name: name }) };

  await withLoading($('#registerBtn'), 'Creating account…', async () => {
    try {
      const data = await authService.register(payload);   // resolves only after the backend stored the account in MySQL
      const mailNote = data.email_verification_email_sent === false
        ? ' We could not send the verification email — use "Send the link again" on the next page.'
        : '';
      showMessage(okBox, 'Account created successfully! Redirecting you to the login page…' + mailNote, 'success');
      form.querySelectorAll('input').forEach((i) => { i.disabled = true; });
      const demo = data.mail_mode === 'demo' ? '&demo=1' : '';
      setTimeout(() => location.replace(`login.html?registered=1${demo}`), mailNote ? 3500 : 1800);
    } catch (error) {
      if (error.status === 409) {
        setFieldError(form, 'email', 'An account with this email already exists.');
        field(form, 'email').focus();
      } else if (error.status === 422) {
        const leftovers = applyFieldErrors(form, error.errors, { full_name: 'fullName', company_name: 'fullName' });
        if (leftovers.length) showMessage(errorBox, leftovers.join(' '));
      } else if (error.status === 429) {
        showMessage(errorBox, 'Too many attempts. Please wait a few minutes and try again.');
      } else {
        showMessage(errorBox, error.status === 0 ? error.message : 'We could not create your account right now. Please try again.');
      }
    }
  });
});
