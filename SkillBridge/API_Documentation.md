# SkillBridge - API Documentation

Base URL (Laragon): `http://localhost/SkillBridge/api/`

## Conventions

- Requests with a body use `Content-Type: application/json` (except CV upload: `multipart/form-data`).
- Success: `{ "success": true, "message": "...", "data": { ... } }`
- Error: `{ "success": false, "message": "...", "errors": { "field": "reason" } }`
- Status codes: `200` OK, `201` created, `400` bad request/token, `401` not logged in / bad credentials, `403` forbidden (role, CSRF, disabled), `404` not found, `405` wrong method, `409` conflict (duplicate), `415` wrong content type, `422` validation failed, `429` too many login attempts, `500` server error.
- **Session**: PHP session cookie `skillbridge_session`. Browser code must use `fetch(..., { credentials: 'include' })`.
- **CSRF**: get a token from `GET auth/csrf.php` (also returned by login and `/me`) and send it as header `X-CSRF-Token` on every `POST`, `PUT`, `PATCH`, `DELETE` (login and register included). Not needed for `GET`, `verify-email`, `reset-password`, `forgot-password`, `resend-verification`.
- Pagination (where available): `?page=1&per_page=10` -> `data.pagination = { page, per_page, total, pages }`.

Auth column: **Public** = anyone, **Any** = any logged-in user, otherwise the required role.

## Authentication

| Method | Endpoint | Auth | Body / params | Result |
|---|---|---|---|---|
| GET | `auth/csrf.php` | Public | - | `data.csrf_token` |
| POST | `auth/register.php` | Public (+CSRF) | Student: `email, password(8-72), role:"Student", full_name, university?, major?` - Company: `email, password, role:"Company", company_name, website?` | `201` `data.user_id`, `email_verification_email_sent`, `company_approval_status`. Account must be verified before login |
| POST | `auth/verify-email.php` | Public | `token` (64 hex) | `200`, or `400` invalid/expired/used |
| POST | `auth/resend-verification.php` | Public | `email` | Always the same message (no account enumeration) |
| POST | `auth/login.php` | Public (+CSRF) | `email, password` | `data.user {id,email,role,status}`, `data.profile {display_name, approval_status}`, `data.csrf_token`. `401` for unknown e-mail / wrong password (identical message), `403` with `errors.reason` = `email_not_verified` or `account_disabled` **only after the password was proven correct**, `429` when throttled |
| GET | `auth/me.php` | Any | - | `data.user`, `data.csrf_token` (`401` when not logged in or session expired) |
| POST | `auth/logout.php` | Any (+CSRF) | - | `200` |
| POST | `auth/forgot-password.php` | Public | `email` | Always the same message |
| POST | `auth/reset-password.php` | Public | `token, password` | `200`, or `400` invalid/expired/used token |
| POST | `auth/change-password.php` | Any (+CSRF) | `current_password, new_password` | `200`, `422` wrong current password |
| DELETE | `account/delete.php` | Any (+CSRF) | `password` | Deletes the account and its data (last active Admin cannot) |

Demo mode only: `GET dev/outbox.php?email=...` lists the demo e-mails (see README). Returns `404` when `MAIL_MODE` is not `demo`.

## Skills

| Method | Endpoint | Auth | Notes |
|---|---|---|---|
| GET | `skills/index.php` | Public | `data.skills[] {id, name}` |

## Student

| Method | Endpoint | Auth | Body / params | Result |
|---|---|---|---|---|
| GET | `student/profile.php` | Student | - | `data.profile {full_name, university, major, bio, cv_original_name, cv_mime_type, cv_size_bytes, cv_uploaded_at, skills[]}` |
| PUT | `student/profile.php` | Student (+CSRF) | `full_name` (required), `university?, major?, bio?, skills?: [skillId,...]` (when `skills` is present it replaces the whole list) | `200` |
| POST | `student/cv_upload.php` | Student (+CSRF) | multipart field `cv` - PDF/DOC/DOCX, max 5 MB | `201` `data {original_name, mime_type, size_bytes, uploaded_at}`; replaces the old CV |
| DELETE | `student/cv_delete.php` | Student (+CSRF) | - | `200`, `404` when no CV |
| GET | `cv/download.php?student_id=ID` | Student (own CV) / Company (only applicants of its jobs) / Admin | - | File download (`Content-Disposition: attachment`) |

## Company

| Method | Endpoint | Auth | Body / params | Result |
|---|---|---|---|---|
| GET | `company/profile.php` | Company | - | `data.profile {company_name, description, website, approval_status, ...}` |
| PUT | `company/profile.php` | Company (+CSRF) | `company_name` (required), `description?, website?` (http/https only) | `200` |

## Jobs

| Method | Endpoint | Auth | Body / params | Result |
|---|---|---|---|---|
| GET | `jobs/index.php` | Public (students also get `match_score` + `match_details`) | `q, location, job_type, page, per_page(<=50)` | `data.jobs[]`, `data.pagination`. Only Published, not expired, from Approved + Active companies |
| GET | `jobs/show.php?id=ID` | Public for visible jobs; owner/Admin for others | - | `data.job` with `skills[] {id,name,weight}`. `404` if not visible |
| GET | `jobs/match.php?id=ID` | Student | - | `data.match {score, matched_skills[], missing_skills[], total_required_skills}` |
| GET | `jobs/mine.php` | Company | `status?, page, per_page` | Company's own jobs with `applications_count`, `skills`, `is_expired` |
| POST | `jobs/create.php` | Company (+CSRF) | `title(3+), description(20+), location?, job_type?, deadline?(YYYY-MM-DD), skills:[{skill_id, weight}]` weights total exactly 100 | `201` `data {job_id, status:"Closed"}` |
| PATCH | `jobs/update.php` | Company owner (+CSRF) | `job_id` + any of `title, description, location, job_type, deadline, skills` | `200` |
| PATCH | `jobs/status.php` | Company owner or Admin (+CSRF) | `job_id, status: Published/Closed/Hidden` | Publishing needs: company Approved, weights = 100, deadline not past. Only Admin can set/lift `Hidden` |
| DELETE | `jobs/delete.php` | Company owner or Admin (+CSRF) | `job_id` | Deletes the job and its applications |

## Applications

| Method | Endpoint | Auth | Body / params | Result |
|---|---|---|---|---|
| POST | `applications/create.php` | Student (+CSRF) | `job_id` | `201` `data.application_id`; `409` duplicate; `404` job unavailable |
| GET | `applications/mine.php` | Student | - | `data.applications[] {application_id, status, applied_at, job_id, job_title, company_name, match{...}}` |
| DELETE | `applications/withdraw.php` | Student (+CSRF) | `application_id` | Only while `Applied` / `Under Review`, otherwise `404` |
| GET | `applications/company.php` | Company (own jobs) / Admin (all) | `status?, job_id?, q?, page, per_page` | `data.applications[] {application_id, status, job_id, job_title, student_id, full_name, university, major, bio, has_cv, match{...}}` |
| PATCH | `applications/status.php` | Company owner or Admin (+CSRF) | `application_id, status: Under Review/Shortlisted/Accepted/Rejected` | `200` |

Application statuses: `Applied` -> `Under Review` -> `Shortlisted` -> `Accepted` / `Rejected`.

## Admin (role `Admin` for all)

| Method | Endpoint | Body / params | Result |
|---|---|---|---|
| GET | `admin/dashboard.php` | - | `data.statistics {users, students, companies, jobs, published_jobs, applications, pending_companies, disabled_users}` |
| GET | `admin/users/index.php` | `role?, status?, page, per_page` | `data.users[]`, `data.pagination` |
| PATCH | `admin/users/status.php` (+CSRF) | `user_id, status: Active/Disabled` | Cannot disable yourself or the last active Admin |
| GET | `admin/companies/index.php` | `approval_status: Pending(default)/Approved/Rejected/All` | `data.companies[]` |
| PATCH | `admin/companies/status.php` (+CSRF) | `company_id, approval_status: Pending/Approved/Rejected` | `200` |
| GET | `admin/jobs/index.php` | `status?, q?, page, per_page` | All jobs in any status |
| GET | `admin/skills/index.php` | - | `data.skills[] {id,name,created_at}` |
| POST | `admin/skills/index.php` (+CSRF) | `name` | `201` `data.skill_id`; `409` duplicate |
| PATCH | `admin/skills/update.php` (+CSRF) | `skill_id, name` | `200` |
| DELETE | `admin/skills/delete.php` (+CSRF) | `skill_id` | `409` if the skill is used by jobs/students |
| GET | `admin/export.php?type=users, jobs or applications` | - | XML file download |

## Quick example (JavaScript)

```js
const API = 'http://localhost/SkillBridge/api/';
let csrf = (await (await fetch(API + 'auth/csrf.php', { credentials: 'include' })).json()).data.csrf_token;

const login = await fetch(API + 'auth/login.php', {
  method: 'POST', credentials: 'include',
  headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
  body: JSON.stringify({ email: 'demo.student@skillbridge.local', password: 'Student@123' })
}).then(r => r.json());
csrf = login.data.csrf_token;   // use the new token after login

await fetch(API + 'applications/create.php', {
  method: 'POST', credentials: 'include',
  headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
  body: JSON.stringify({ job_id: 2 })
});
```


---

## Additions for the front-end integration (2026-12-08)

All new endpoints follow the same rules as above (JSON, `{success, message, data, errors}`, CSRF header on every non-GET).

| Method | Endpoint | Auth | Notes |
|---|---|---|---|
| GET | `meta.php` | Public | `data.roles`, `job_types` (`Full-time`, `Part-time`, `Internship`), `job_statuses`, `application_statuses`, `company_approval_statuses`, `locations` (distinct locations of publicly visible jobs). The front-end reads every vocabulary from here. |
| GET | `auth/me.php` | Session | now also returns `data.profile {display_name, approval_status}` (`approval_status` only for companies). |
| GET | `company/dashboard.php` | Company | `approval_status`, `statistics {published_jobs, closed_jobs, hidden_jobs, applicants}`, `recent_applications[5]` (with `match`). |
| GET | `saved-jobs/index.php` | Student | Saved jobs of the logged-in student (`id, title, company_name, location, job_type, status, deadline, saved_at, is_available, match_score, skills`). `?ids_only=1` returns `data.job_ids` only. |
| POST | `saved-jobs/create.php` | Student (+CSRF) | `{job_id}`. `201`; `409` already saved; `404` job missing / not publicly visible. |
| DELETE | `saved-jobs/delete.php` | Student (+CSRF) | `{job_id}`. Only the caller's own bookmark can be removed (`404` otherwise). |
| POST | `contact/create.php` | Public (+CSRF) | `{name 2-120, email, subject 3-190, message 10-5000}` + hidden honeypot field `website` (must be empty). `201` only after the row is stored. `422` validation / honeypot, `429` more than 5 messages per hour from one address or the same text twice. Only a SHA-256 hash of the client address is stored. |
| GET | `admin/contact/index.php` | Admin | `?page&per_page&unread=1` -> `messages[]`, `unread_count`, `pagination`. |
| PATCH | `admin/contact/status.php` | Admin (+CSRF) | `{message_id, is_read}`. |
| GET | `admin/users/index.php` | Admin | new filter `q` (searches e-mail, student name, company name) and new field `email_verified_at`. |

`jobs/create.php` and `jobs/update.php` now accept only the `job_type` values listed by `meta.php` (`422` otherwise).

New tables: `saved_jobs (student_id, job_id, created_at; PK(student_id, job_id))` and `contact_messages`. See `database/migrations/2026_12_08_frontend_integration.sql`.
