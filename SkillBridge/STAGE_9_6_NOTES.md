# Stage 9.6 — Integration fixes (batch 2)

Applies on top of the Stage 9.5.2 package plus the earlier `jobs/mine.php` + `applications/company.php` patch.
No SQL migration is required.

## Changes

| Area | File | Change |
|---|---|---|
| Timezone | `config/database.php` | Every DB session runs `SET time_zone = '+00:00'`. `NOW()`, `CURDATE()` and TIMESTAMP columns are UTC, matching PHP (`date_default_timezone_set('UTC')`). |
| Disabled Company | `api/jobs/index.php`, `show.php`, `match.php`, `api/applications/create.php` | Jobs of a Disabled Company are not listed, not shown (404 for the public, still visible to Admin), cannot be matched and cannot be applied to. |
| Disabled Student | `api/applications/company.php`, `api/cv/download.php` | A Company no longer sees the applications or CV of a Disabled Student. Admin still sees everything. |
| Hidden = moderation | `api/jobs/status.php` | Only an Admin can set `Hidden` or change a `Hidden` job. A Company gets 403 and should use `Closed` to withdraw a job. |
| Admin jobs list | `api/admin/jobs/index.php` (new) | `GET` Admin only. Filters: `status`, `q` (title or company name), `page`, `per_page`. Returns `company_status`, `applications_count`, `is_expired`. |

## Behaviour decisions to remember

- `deadline` is a DATE interpreted as a UTC calendar day. A job with deadline 2026-12-10 stays open until 2026-12-10 23:59:59 UTC.
- All API timestamps (`created_at`, `applied_at`, `updated_at`) are UTC strings (`YYYY-MM-DD HH:MM:SS`). The frontend should convert them for display.
- After the timezone change, old TIMESTAMP values are displayed in UTC automatically. Old `cv_uploaded_at` values (a DATETIME column written with the old local time) stay as they were; this only affects development data.
- README sentence "owning Company or Admin can change status (publishing, closing, or hiding)" becomes: Company may Publish/Close its own jobs, only Admin may Hide/Unhide.

## Verified by an integration run (35 checks, 0 failures)

PHP 8.3 + MariaDB 10.11 with the DB default timezone forced to -08:00 (the same offset your Laragon MySQL has), schema.sql + seed.sql. Not yet run on your Laragon MySQL: re-run the 5 test pages after applying.
