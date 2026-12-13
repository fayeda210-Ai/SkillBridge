import { API_BASE } from '../config.js';
import { getCsrfToken, setCsrfToken, clearCsrfToken } from './csrf.js';

/** Error thrown for every failed request: HTTP errors, validation errors and network failures. */
export class ApiError extends Error {
  constructor(message, { status = 0, errors = {}, data = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors || {};
    this.data = data;
  }
  /** Machine readable reason sent by the backend for some 403 responses (e.g. email_not_verified). */
  get reason() { return this.errors?.reason || null; }
}

const STATE_CHANGING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
let unauthorizedHandler = null;

/** Registered by session.js: called when a protected request comes back 401 (session expired / logged out). */
export function setUnauthorizedHandler(fn) { unauthorizedHandler = fn; }

function buildUrl(path, query) {
  const url = API_BASE + path;
  if (!query) return url;
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value) !== '') params.set(key, String(value));
  });
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

async function parse(response) {
  const text = await response.text();
  if (!text) return {};
  try { return JSON.parse(text); } catch { return null; }
}

function messageFor(status) {
  if (status === 429) return 'Too many requests. Please wait a moment and try again.';
  if (status >= 500) return 'Something went wrong on the server. Please try again later.';
  return 'Unexpected response from the server.';
}

/**
 * request('POST', 'auth/login.php', { body, query, formData, noAuthRedirect })
 * Resolves with the backend's `data` object, rejects with ApiError.
 */
export async function request(method, path, options = {}) {
  const { query, body, formData, signal, noAuthRedirect = false, _retried = false } = options;
  const headers = { Accept: 'application/json' };
  let payload;

  if (formData) {
    payload = formData; // the browser sets the multipart boundary itself
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  if (STATE_CHANGING.has(method)) {
    try {
      headers['X-CSRF-Token'] = await getCsrfToken();
    } catch {
      throw new ApiError('Unable to reach the server. Check your connection and try again.', { status: 0 });
    }
  }

  let response;
  try {
    response = await fetch(buildUrl(path, query), { method, headers, body: payload, credentials: 'include', signal });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new ApiError('Unable to reach the server. Check your connection and try again.', { status: 0 });
  }

  const json = await parse(response);

  if (response.ok && json && json.success !== false) {
    if (json.data?.csrf_token) setCsrfToken(json.data.csrf_token);
    return json.data ?? {};
  }

  const message = json?.message || messageFor(response.status);
  const errors = json?.errors && typeof json.errors === 'object' ? json.errors : {};

  // The CSRF token can go stale (e.g. session regenerated): fetch a new one and retry exactly once.
  if (response.status === 403 && message === 'CSRF token validation failed' && !_retried && STATE_CHANGING.has(method)) {
    clearCsrfToken();
    return request(method, path, { ...options, _retried: true });
  }

  if (response.status === 401 && !noAuthRedirect && unauthorizedHandler) {
    unauthorizedHandler(message);
  }

  throw new ApiError(message, { status: response.status, errors, data: json?.data ?? null });
}

export const api = {
  get: (path, options) => request('GET', path, options),
  post: (path, body, options) => request('POST', path, { ...options, body }),
  put: (path, body, options) => request('PUT', path, { ...options, body }),
  patch: (path, body, options) => request('PATCH', path, { ...options, body }),
  delete: (path, body, options) => request('DELETE', path, { ...options, body }),
  upload: (path, formData, options) => request('POST', path, { ...options, formData }),
};

/** Downloads a protected file (CV, XML export) through fetch so permission errors can be shown nicely. */
export async function downloadFile(path, query, fallbackName = 'download') {
  let response;
  try {
    response = await fetch(buildUrl(path, query), { credentials: 'include' });
  } catch {
    throw new ApiError('Unable to reach the server. Check your connection and try again.', { status: 0 });
  }
  if (!response.ok) {
    const json = await parse(response);
    if (response.status === 401 && unauthorizedHandler) unauthorizedHandler(json?.message);
    throw new ApiError(json?.message || messageFor(response.status), { status: response.status });
  }
  const blob = await response.blob();
  let filename = fallbackName;
  const disposition = response.headers.get('Content-Disposition') || '';
  const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
  const plain = /filename="?([^";]+)"?/i.exec(disposition);
  try {
    if (utf8) filename = decodeURIComponent(utf8[1]);
    else if (plain) filename = plain[1];
  } catch { /* keep fallback */ }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return filename;
}
