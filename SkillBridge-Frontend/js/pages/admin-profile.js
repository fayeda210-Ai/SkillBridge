import { bootPage } from '../core/boot.js';
import { field, $ } from '../utils/dom.js';
import { authService } from '../services/auth.service.js';
import * as v from '../utils/validators.js';
import { withLoading } from '../ui/loading.js';
import { showMessage, hideMessage, clearFieldErrors, setFieldError, applyFieldErrors, liveClear, toast } from '../ui/feedback.js';

const session = await bootPage({ roles: ['Admin'] });
$('#adminEmail').textContent = session.user.email;

const form = $('#passwordForm');
const box = $('#formError');
liveClear(form);

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  hideMessage(box); clearFieldErrors(form);
  const current = field(form, 'current_password').value;
  const next = field(form, 'new_password').value;
  const confirm = field(form, 'confirm_password').value;
  const problems = v.collect({
    current_password: () => v.required(current, 'Current password'),
    new_password: () => v.password(next),
    confirm_password: () => (confirm !== next ? 'Passwords do not match.' : ''),
  });
  if (Object.keys(problems).length) {
    Object.entries(problems).forEach(([f, m]) => setFieldError(form, f, m));
    form.querySelector('.invalid')?.focus();
    return;
  }
  await withLoading($('#savePasswordBtn'), 'Updating…', async () => {
    try {
      await authService.changePassword(current, next);
      form.reset();
      showMessage(box, 'Password updated.', 'success');
      toast('Password updated.');
    } catch (error) {
      const rest = applyFieldErrors(form, error.errors || {});
      if (rest.length || !Object.keys(error.errors || {}).length) showMessage(box, rest.join(' ') || error.message);
    }
  });
});
