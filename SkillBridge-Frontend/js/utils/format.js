const MS_DAY = 86400000;

/** MySQL gives 'YYYY-MM-DD HH:MM:SS' in UTC; a plain 'YYYY-MM-DD' is a calendar date. */
export function parseDate(value) {
  if (!value) return null;
  const text = String(value);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(text)
    ? new Date(text + 'T00:00:00Z')
    : new Date(text.includes('T') ? text : text.replace(' ', 'T') + 'Z');
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value) {
  const date = parseDate(value);
  return date ? date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }) : '—';
}

export function formatDateTime(value) {
  const date = parseDate(value);
  return date
    ? date.toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '—';
}

export function timeAgo(value) {
  const date = parseDate(value);
  if (!date) return '';
  const days = Math.floor((Date.now() - date.getTime()) / MS_DAY);
  if (days <= 0) return 'today';
  if (days === 1) return '1 day ago';
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return months === 1 ? '1 month ago' : `${months} months ago`;
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function formatScore(value) {
  const number = Number(value);
  return Number.isFinite(number) ? `${Math.round(number)}%` : '—';
}

export function formatBytes(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n)) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function initial(name) {
  const text = String(name || '').trim();
  return text ? text[0].toUpperCase() : '?';
}

export function plural(count, one, many = one + 's') {
  return `${count} ${count === 1 ? one : many}`;
}

/** CSS badge class for every status vocabulary used by the backend. */
const BADGES = {
  Applied: 'badge-blue',
  'Under Review': 'badge-gray',
  Shortlisted: 'badge-orange',
  Accepted: 'badge-green2',
  Rejected: 'badge-red',
  Published: 'badge-green2',
  Closed: 'badge-red',
  Hidden: 'badge-gray',
  Active: 'badge-green2',
  Disabled: 'badge-red',
  Pending: 'badge-orange',
  Approved: 'badge-green2',
};
export const badgeClass = (status) => `badge ${BADGES[status] || 'badge-gray'}`;

export const matchClass = (score) => (Number(score) >= 50 ? 'badge match-high' : 'badge match-low');

/** Build "Cairo · Full-time" style subtitles skipping empty parts. */
export function joinMeta(...parts) {
  return parts.filter((p) => p !== null && p !== undefined && String(p).trim() !== '').join(' · ');
}
