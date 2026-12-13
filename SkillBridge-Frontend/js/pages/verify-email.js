import { bootPage } from '../core/boot.js';
import { field, $, el } from '../utils/dom.js';
import { authService } from '../services/auth.service.js';
import { withLoading } from '../ui/loading.js';
import { showMessage, hideMessage, clearFieldErrors, setFieldError, liveClear } from '../ui/feedback.js';
import * as v from '../utils/validators.js';

await bootPage({ layout: 'auth' });

const stateBox = $('#verifyState');
const resend = $('#resendForm');
const query = new URLSearchParams(location.search);
const token = (query.get('token') || '').trim();

function show(ok, title, text) {
  stateBox.replaceChildren(
    el('div', { class: `verify-icon${ok ? '' : ' fail'}`, 'aria-hidden': 'true', text: ok ? '✓' : '!' }),
    el('h2', { text: title }),
    el('p', { class: 'gray', text }));
}

if (token) {
  try {
    await authService.verifyEmail(token);
    show(true, 'Email verified', 'Your email address is confirmed. You can now sign in.');
    $('#backToLogin').textContent = 'Continue to Login';
    $('#backToLogin').href = 'login.html?verified=1';
    $('#backToLogin').className = 'btn auth-btn';
  } catch (error) {
    show(false, 'Verification failed', error.status === 400
      ? 'This verification link is invalid, has expired or was already used. You can request a new one below.'
      : error.message);
    resend.hidden = false;
  }
} else {
  show(false, 'No verification token', 'Open the link from your verification email, or request a new one below.');
  resend.hidden = false;
}

if (!resend.hidden) {
  const email = (query.get('email') || '').trim();
  if (email) field(resend, 'email').value = email;
  liveClear(resend);
  const box = $('#resendMsg');
  resend.addEventListener('submit', async (event) => {
    event.preventDefault();
    hideMessage(box); clearFieldErrors(resend);
    const address = field(resend, 'email').value.trim();
    const problem = v.email(address);
    if (problem) return setFieldError(resend, 'email', problem);
    await withLoading($('#resendBtn'), 'Sending…', async () => {
      try {
        await authService.resendVerification(address);
        showMessage(box, 'If this account still needs verification, a new email has been sent. Check your inbox.', 'success');
      } catch (error) {
        showMessage(box, error.status === 429 ? 'Please wait a little before requesting another email.' : error.message);
      }
    });
  });
}
