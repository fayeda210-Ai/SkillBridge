import { LIMITS } from '../config.js';

/** Each validator returns an error message, or '' when the value is fine. The backend re-validates everything. */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const required = (value, label = 'This field') => (String(value ?? '').trim() === '' ? `${label} is required.` : '');

export function email(value) {
  const v = String(value ?? '').trim();
  if (v === '') return 'Email is required.';
  if (v.length > 190 || !EMAIL_RE.test(v)) return 'Enter a valid email address.';
  return '';
}

export function password(value, { checkStrength = true } = {}) {
  const v = String(value ?? '');
  if (v === '') return 'Password is required.';
  if (!checkStrength) return '';
  if (v.length < LIMITS.passwordMin) return `Password must be at least ${LIMITS.passwordMin} characters.`;
  if (new TextEncoder().encode(v).length > LIMITS.passwordMaxBytes) return `Password must not exceed ${LIMITS.passwordMaxBytes} bytes.`;
  return '';
}

export function length(value, { min = 0, max = Infinity, label = 'This field', optional = false } = {}) {
  const v = String(value ?? '').trim();
  if (v === '') return optional ? '' : `${label} is required.`;
  if (v.length < min) return `${label} must be at least ${min} characters.`;
  if (v.length > max) return `${label} must not exceed ${max} characters.`;
  return '';
}

export function httpUrl(value, { optional = true } = {}) {
  const v = String(value ?? '').trim();
  if (v === '') return optional ? '' : 'Website is required.';
  try {
    const url = new URL(v);
    return url.protocol === 'http:' || url.protocol === 'https:' ? '' : 'Enter a valid http(s) URL.';
  } catch { return 'Enter a valid http(s) URL (e.g. https://example.com).'; }
}

export function cvFile(file) {
  if (!file) return 'Choose a file first.';
  const ext = file.name.split('.').pop().toLowerCase();
  if (!LIMITS.cvExtensions.includes(ext)) return 'Only PDF, DOC or DOCX files are accepted.';
  if (file.size < 1) return 'The file is empty.';
  if (file.size > LIMITS.cvMaxBytes) return 'The file is larger than 5 MB.';
  return '';
}

/** validateAll({ email: () => email(v) , ... }) -> { fieldId: message } containing only failures */
export function collect(checks) {
  const errors = {};
  for (const [field, check] of Object.entries(checks)) {
    const message = check();
    if (message) errors[field] = message;
  }
  return errors;
}
