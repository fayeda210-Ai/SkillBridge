import { bootPage } from '../core/boot.js';
import { field, $, el } from '../utils/dom.js';
import { BACKEND_ROOT } from '../config.js';
import { authService } from '../services/auth.service.js';
import { roleHome, canAccess, safeNext } from '../core/auth-guard.js';
import { setFlash } from '../core/session.js';
import { withLoading } from '../ui/loading.js';
import { showMessage, hideMessage, clearFieldErrors, setFieldError, liveClear } from '../ui/feedback.js';
import * as v from '../utils/validators.js';

await bootPage({ guestOnly: true, layout: 'auth' });

const form = $('#loginForm');
const errorBox = $('#errorMsg');
const notice = $('#authNotice');
const query = new URLSearchParams(location.search);
liveClear(form);

// notices that arrive through the URL
if (query.get('registered') === '1') {
  const parts = ['Your account was created. Please verify your email address, then sign in with the details you registered.'];
  showMessage(notice, parts[0], 'success');
  if (query.get('demo') === '1') {
    notice.append(' ', el('a', { href: BACKEND_ROOT + 'demo-mailbox.html', text: 'Open the demo mailbox to find your verification link.' }));
  }
} else if (query.get('verified') === '1') {
  showMessage(notice, 'Your email is verified. You can sign in now.', 'success');
} else if (query.get('role')) {
  const role = query.get('role');
  if (role === 'Student' || role === 'Company') showMessage(notice, `Sign in with your ${role.toLowerCase()} account to continue. New here? Create an account first.`, 'info');
  if (notice.textContent) notice.append(' ', el('a', { href: `register.html?role=${encodeURIComponent(role)}`, text: 'Register' }));
}

function explain(error, email) {
  hideMessage(errorBox);
  if (error.status === 0) return showMessage(errorBox, error.message);
  if (error.status === 429) return showMessage(errorBox, 'Too many login attempts. Please wait a few minutes and try again.');
  if (error.reason === 'email_not_verified') {
    showMessage(errorBox, 'Your email address is not verified yet. Check your inbox for the verification link. ');
    errorBox.append(el('a', { href: `verify-email.html?email=${encodeURIComponent(email)}`, text: 'Send the link again' }));
    return;
  }
  if (error.reason === 'account_disabled') return showMessage(errorBox, 'This account has been disabled. Please contact support.');
  if (error.status === 401) return showMessage(errorBox, 'Invalid email or password');
  if (error.status === 422) return showMessage(errorBox, 'Please check the details you entered.');
  return showMessage(errorBox, 'We could not sign you in right now. Please try again.');
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  hideMessage(errorBox);
  clearFieldErrors(form);

  const email = field(form, 'email').value.trim();
  const password = field(form, 'password').value;
  const problems = v.collect({ email: () => v.email(email), password: () => v.password(password, { checkStrength: false }) });
  if (Object.keys(problems).length) {
    Object.entries(problems).forEach(([field, message]) => setFieldError(form, field, message));
    form.querySelector('.invalid')?.focus();
    return;
  }

  await withLoading($('#loginBtn'), 'Signing in…', async () => {
    try {
      const { user, profile } = await authService.login(email, password);
      if (user.role === 'Company' && profile?.approval_status === 'Pending') {
        setFlash('Signed in. Your company is awaiting admin approval — you cannot publish jobs until it is approved.', 'warning');
      } else if (user.role === 'Company' && profile?.approval_status === 'Rejected') {
        setFlash('Signed in. Your company registration was rejected, so publishing is disabled.', 'error');
      } else {
        setFlash(`Welcome back${profile?.display_name ? ', ' + profile.display_name : ''}!`, 'success');
      }
      const next = safeNext(query.get('next') || '');
      const page = next.split('?')[0];
      location.replace(next && canAccess(user.role, page) ? next : roleHome(user.role));
    } catch (error) {
      explain(error, email);
    }
  });
});
