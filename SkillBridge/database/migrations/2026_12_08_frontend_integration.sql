-- 2026-12-08  Front-end integration
-- Safe to run on a NEW or an OLD database (everything is IF NOT EXISTS / idempotent).
-- HeidiSQL: File > Run SQL file...  (the database must already exist: skillbridge)
USE skillbridge;
SET NAMES utf8mb4;

-- Saved jobs (bookmarks): one row per (student, job). The primary key blocks duplicates and the
-- foreign keys remove the bookmark automatically when the student or the job is deleted.
CREATE TABLE IF NOT EXISTS saved_jobs (
    student_id BIGINT UNSIGNED NOT NULL,
    job_id BIGINT UNSIGNED NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (student_id, job_id),
    KEY idx_saved_jobs_job (job_id),
    CONSTRAINT fk_saved_jobs_student
      FOREIGN KEY (student_id) REFERENCES student_profiles (user_id)
      ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_saved_jobs_job
      FOREIGN KEY (job_id) REFERENCES jobs (id)
      ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Messages sent from the public Contact form. Only a hash of the sender's address is stored (spam throttling).
CREATE TABLE IF NOT EXISTS contact_messages (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id BIGINT UNSIGNED NULL,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(190) NOT NULL,
    subject VARCHAR(190) NOT NULL,
    message TEXT NOT NULL,
    ip_hash CHAR(64) NOT NULL,
    is_read TINYINT(1) NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_contact_created (created_at),
    KEY idx_contact_ip_created (ip_hash, created_at),
    CONSTRAINT fk_contact_messages_user
      FOREIGN KEY (user_id) REFERENCES users (id)
      ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------------------------
-- Unify jobs.job_type with the vocabulary the API accepts: Full-time / Part-time / Internship.
-- Step 1 (read-only): list what is stored right now.
--   SELECT job_type, COUNT(*) FROM jobs GROUP BY job_type;
-- Step 2: only spelling variants of the SAME meaning are rewritten. Any other value is left untouched
--         (and is reported by the query at the end) so nothing is changed blindly.
UPDATE jobs SET job_type = 'Full-time'
 WHERE job_type IS NOT NULL AND job_type <> 'Full-time'
   AND LOWER(REPLACE(REPLACE(job_type, ' ', ''), '-', '')) = 'fulltime';
UPDATE jobs SET job_type = 'Part-time'
 WHERE job_type IS NOT NULL AND job_type <> 'Part-time'
   AND LOWER(REPLACE(REPLACE(job_type, ' ', ''), '-', '')) = 'parttime';
UPDATE jobs SET job_type = 'Internship'
 WHERE job_type IS NOT NULL AND job_type <> 'Internship'
   AND LOWER(REPLACE(REPLACE(job_type, ' ', ''), '-', '')) IN ('internship', 'intern');

-- Anything listed here is NOT one of the three allowed values and needs a manual decision:
SELECT id, title, job_type FROM jobs
 WHERE job_type IS NOT NULL AND job_type NOT IN ('Full-time', 'Part-time', 'Internship');
