# Stage 9.7 — Session expiry on public endpoints + small API consistency fixes

Apply on top of Stage 9.6. No SQL migration is required.

| File | Change |
|---|---|
| `includes/auth.php` | An expired login no longer returns 401 on every endpoint. The expired session is dropped and the request continues as anonymous with a fresh session. Public endpoints (job list, job details, `csrf.php`) keep working. Protected endpoints answer `401 Session expired. Please sign in again.` on the request that detected the expiry (also for a POST/PUT/PATCH sent with the old CSRF token), then `401 Authentication required`. |
| `api/jobs/show.php` | Skill `weight` is now a number (it was the string `"30.00"`), same as `jobs/mine.php`. |
| `api/applications/mine.php` | Adds `status` and `job_title` (same names as `applications/company.php`). `application_status` and `title` are kept so nothing existing breaks. |
| `.htaccess` (root) | `Options -Indexes` (no directory listing) and denies direct HTTP access to `.md`, `.sql`, `.log`, `.env`, `.ini` files and dotfiles such as `.gitignore`. |
| `database/.htaccess`, `includes/.htaccess`, `config/.htaccess` | `Require all denied`. PHP still includes these files from disk; only direct browser requests are blocked. |

## Frontend note
Handle `401` globally: on `Session expired...` show the login page. A public page never fails because of an old cookie anymore.

## Not covered here
`.htaccess` files need Apache 2.4 with `AllowOverride` enabled (Laragon default). Check in the browser:
`/SkillBridge/`, `/SkillBridge/database/seed.sql`, `/SkillBridge/README.md`, `/SkillBridge/includes/auth.php` must not show content.
`tests/` is still reachable on purpose. Remove it before any deployment.

Verified with 14 integration checks plus the Stage 9.6 regression checks (PHP 8.3, MariaDB 10.11, DB default timezone -08:00). Re-run the 5 test pages after applying.
