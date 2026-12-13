-- SkillBridge - complete database (schema + demo accounts + presentation data).
-- Import with HeidiSQL: File > Run SQL file... (or paste into a query tab and run). Safe on a fresh server.

-- SkillBridge MVP database schema
-- Target: MySQL 8.0.16+ (CHECK constraints are enforced from 8.0.16)
-- Run this file once from MySQL/phpMyAdmin.

CREATE DATABASE IF NOT EXISTS skillbridge
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE skillbridge;
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS users (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    email VARCHAR(190) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('Student', 'Company', 'Admin') NOT NULL,
    status ENUM('Active', 'Disabled') NOT NULL DEFAULT 'Active',
    email_verified_at DATETIME NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_users_email (email),
    KEY idx_users_role_status (role, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- Hashed login throttling identifiers; no raw email or IP is stored.
CREATE TABLE IF NOT EXISTS auth_login_attempts (
    identifier_hash CHAR(64) NOT NULL,
    attempts SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    window_started_at DATETIME NOT NULL,
    blocked_until DATETIME NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (identifier_hash),
    KEY idx_auth_login_blocked_until (blocked_until)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_profiles (
    user_id BIGINT UNSIGNED NOT NULL,
    full_name VARCHAR(120) NOT NULL,
    university VARCHAR(160) NULL,
    major VARCHAR(160) NULL,
    bio TEXT NULL,
    cv_storage_name VARCHAR(255) NULL,
    cv_original_name VARCHAR(255) NULL,
    cv_mime_type VARCHAR(100) NULL,
    cv_size_bytes INT UNSIGNED NULL,
    cv_uploaded_at DATETIME NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id),
    CONSTRAINT fk_student_profiles_user
      FOREIGN KEY (user_id) REFERENCES users (id)
      ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT chk_student_cv_metadata CHECK (
      (cv_storage_name IS NULL AND cv_original_name IS NULL AND cv_mime_type IS NULL AND cv_size_bytes IS NULL AND cv_uploaded_at IS NULL)
      OR
      (cv_storage_name IS NOT NULL AND cv_original_name IS NOT NULL AND cv_mime_type IS NOT NULL AND cv_size_bytes IS NOT NULL AND cv_uploaded_at IS NOT NULL)
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS company_profiles (
    user_id BIGINT UNSIGNED NOT NULL,
    company_name VARCHAR(180) NOT NULL,
    description TEXT NULL,
    website VARCHAR(255) NULL,
    approval_status ENUM('Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id),
    CONSTRAINT fk_company_profiles_user
      FOREIGN KEY (user_id) REFERENCES users (id)
      ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS skills (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_skills_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_skills (
    student_id BIGINT UNSIGNED NOT NULL,
    skill_id BIGINT UNSIGNED NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (student_id, skill_id),
    KEY idx_student_skills_skill (skill_id),
    CONSTRAINT fk_student_skills_student
      FOREIGN KEY (student_id) REFERENCES student_profiles (user_id)
      ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_student_skills_skill
      FOREIGN KEY (skill_id) REFERENCES skills (id)
      ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS jobs (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    company_id BIGINT UNSIGNED NOT NULL,
    title VARCHAR(180) NOT NULL,
    description TEXT NOT NULL,
    location VARCHAR(180) NULL,
    job_type VARCHAR(50) NULL,
    status ENUM('Published', 'Closed', 'Hidden') NOT NULL DEFAULT 'Closed',
    deadline DATE NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_jobs_company_status (company_id, status),
    KEY idx_jobs_status_created (status, created_at),
    KEY idx_jobs_deadline (deadline),
    CONSTRAINT fk_jobs_company
      FOREIGN KEY (company_id) REFERENCES company_profiles (user_id)
      ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS job_skills (
    job_id BIGINT UNSIGNED NOT NULL,
    skill_id BIGINT UNSIGNED NOT NULL,
    weight DECIMAL(5,2) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (job_id, skill_id),
    KEY idx_job_skills_skill (skill_id),
    CONSTRAINT chk_job_skill_weight CHECK (weight >= 0.00 AND weight <= 100.00),
    CONSTRAINT fk_job_skills_job
      FOREIGN KEY (job_id) REFERENCES jobs (id)
      ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_job_skills_skill
      FOREIGN KEY (skill_id) REFERENCES skills (id)
      ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS applications (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    job_id BIGINT UNSIGNED NOT NULL,
    student_id BIGINT UNSIGNED NOT NULL,
    status ENUM('Applied', 'Under Review', 'Shortlisted', 'Accepted', 'Rejected') NOT NULL DEFAULT 'Applied',
    applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_applications_job_student (job_id, student_id),
    KEY idx_applications_student_date (student_id, applied_at),
    KEY idx_applications_job_status (job_id, status),
    CONSTRAINT fk_applications_job
      FOREIGN KEY (job_id) REFERENCES jobs (id)
      ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_applications_student
      FOREIGN KEY (student_id) REFERENCES student_profiles (user_id)
      ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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

-- Match Score is calculated by the backend at request time, not stored here.


CREATE TABLE IF NOT EXISTS account_action_tokens (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id BIGINT UNSIGNED NOT NULL,
    token_hash CHAR(64) NOT NULL,
    purpose ENUM('email_verification', 'password_reset') NOT NULL,
    expires_at DATETIME NOT NULL,
    consumed_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_account_action_token_hash (token_hash),
    KEY idx_account_action_user_purpose (user_id, purpose, expires_at),
    CONSTRAINT fk_account_action_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- DEVELOPMENT ONLY. Do not use these demo accounts in production.
-- Demo passwords:
--   demo.student@skillbridge.local  / Student@123
--   demo.company@skillbridge.local  / Company@123
--   demo.admin@skillbridge.local    / Admin@123
-- Hashes below were generated with PHP password_hash(..., PASSWORD_DEFAULT).

USE skillbridge;

INSERT IGNORE INTO users (email, password_hash, role, status, email_verified_at) VALUES
('demo.student@skillbridge.local', '$2y$12$AmpFEimsq0mxnFLUhOMphuFEnegd2Egs/Un0Dto6ww1.KRGWtpQ3C', 'Student', 'Active', UTC_TIMESTAMP()),
('demo.company@skillbridge.local', '$2y$12$zRSiHsXk.gK5OK1cwcYGf.QC7XbauUyvuhEEgSOP8YsXUj1HUOEga', 'Company', 'Active', UTC_TIMESTAMP()),
('demo.admin@skillbridge.local', '$2y$12$TcyReN.6DQ80P/teqz1.6OvgSGwErUNtmOwTiwNGAcUNUaGEoHn9C', 'Admin', 'Active', UTC_TIMESTAMP());

SET @student_id = (SELECT id FROM users WHERE email = 'demo.student@skillbridge.local' LIMIT 1);
SET @company_id = (SELECT id FROM users WHERE email = 'demo.company@skillbridge.local' LIMIT 1);

INSERT INTO student_profiles (user_id, full_name, university, major, bio)
VALUES (@student_id, 'Demo Student', 'Damanhur University', 'Computer Science', 'Demo student profile for local testing.')
ON DUPLICATE KEY UPDATE
  full_name = VALUES(full_name),
  university = VALUES(university),
  major = VALUES(major),
  bio = VALUES(bio);

INSERT INTO company_profiles (user_id, company_name, description, website, approval_status)
VALUES (@company_id, 'SkillBridge Demo Company', 'A sample company profile for local testing.', 'https://example.com', 'Approved')
ON DUPLICATE KEY UPDATE
  company_name = VALUES(company_name),
  description = VALUES(description),
  website = VALUES(website),
  approval_status = 'Approved';

INSERT IGNORE INTO skills (name) VALUES
('HTML'), ('CSS'), ('JavaScript'), ('SQL'), ('PHP'), ('Bootstrap');

SET @html_id = (SELECT id FROM skills WHERE name = 'HTML' LIMIT 1);
SET @css_id = (SELECT id FROM skills WHERE name = 'CSS' LIMIT 1);
SET @javascript_id = (SELECT id FROM skills WHERE name = 'JavaScript' LIMIT 1);
SET @sql_id = (SELECT id FROM skills WHERE name = 'SQL' LIMIT 1);

INSERT IGNORE INTO student_skills (student_id, skill_id) VALUES
(@student_id, @html_id),
(@student_id, @css_id),
(@student_id, @sql_id);

-- Create the sample job only once. It is published with weights totaling 100%.
INSERT INTO jobs (company_id, title, description, location, job_type, status, deadline)
SELECT @company_id, 'Junior Web Developer',
       'A sample junior role for testing job search, applications and skill matching.',
       'Remote', 'Internship', 'Published', DATE_ADD(CURDATE(), INTERVAL 30 DAY)
FROM DUAL
WHERE NOT EXISTS (
    SELECT 1 FROM jobs
    WHERE company_id = @company_id AND title = 'Junior Web Developer'
);

SET @job_id = (
    SELECT id FROM jobs
    WHERE company_id = @company_id AND title = 'Junior Web Developer'
    ORDER BY id LIMIT 1
);

INSERT INTO job_skills (job_id, skill_id, weight) VALUES
(@job_id, @html_id, 40.00),
(@job_id, @css_id, 30.00),
(@job_id, @javascript_id, 20.00),
(@job_id, @sql_id, 10.00)
ON DUPLICATE KEY UPDATE weight = VALUES(weight);

-- Expected demo Match Score for this seeded student/job pair: 80%.
INSERT IGNORE INTO applications (job_id, student_id, status)
VALUES (@job_id, @student_id, 'Applied');

-- SkillBridge presentation data (run AFTER schema.sql and seed.sql; database.sql already contains all three).
-- Adds more skills, two approved companies with jobs, one PENDING company (so the Admin can approve it live),
-- a second student and a few applications in different statuses.
-- Every account below uses the same demo passwords as seed.sql:
--   Student@123 (students) / Company@123 (companies). See Demo_Accounts.md.

USE skillbridge;
SET NAMES utf8mb4;

INSERT IGNORE INTO skills (name) VALUES
('Python'), ('Java'), ('React'), ('Node.js'), ('MySQL'), ('Git'), ('UI/UX Design'), ('Figma'),
('Laravel'), ('Flutter'), ('Data Analysis'), ('Communication'), ('Teamwork'), ('Problem Solving');

-- Reuse the password hashes already used in seed.sql (same passwords).
SET @student_hash = (SELECT password_hash FROM users WHERE email = 'demo.student@skillbridge.local' LIMIT 1);
SET @company_hash = (SELECT password_hash FROM users WHERE email = 'demo.company@skillbridge.local' LIMIT 1);

INSERT IGNORE INTO users (email, password_hash, role, status, email_verified_at) VALUES
('sara.student@skillbridge.local',  @student_hash, 'Student', 'Active', UTC_TIMESTAMP()),
('omar.student@skillbridge.local',  @student_hash, 'Student', 'Active', UTC_TIMESTAMP()),
('technova.company@skillbridge.local', @company_hash, 'Company', 'Active', UTC_TIMESTAMP()),
('newstartup.company@skillbridge.local', @company_hash, 'Company', 'Active', UTC_TIMESTAMP());

SET @sara   = (SELECT id FROM users WHERE email = 'sara.student@skillbridge.local');
SET @omar   = (SELECT id FROM users WHERE email = 'omar.student@skillbridge.local');
SET @demo_s = (SELECT id FROM users WHERE email = 'demo.student@skillbridge.local');
SET @demo_c = (SELECT id FROM users WHERE email = 'demo.company@skillbridge.local');
SET @nova   = (SELECT id FROM users WHERE email = 'technova.company@skillbridge.local');
SET @newco  = (SELECT id FROM users WHERE email = 'newstartup.company@skillbridge.local');

INSERT INTO student_profiles (user_id, full_name, university, major, bio) VALUES
(@sara, 'Sara Ahmed', 'Damanhur University', 'Computer Science', 'Front-end enthusiast who loves building clean interfaces.'),
(@omar, 'Omar Hassan', 'Damanhur University', 'Information Systems', 'Interested in databases and backend development.')
ON DUPLICATE KEY UPDATE full_name = VALUES(full_name);

INSERT INTO company_profiles (user_id, company_name, description, website, approval_status) VALUES
(@nova,  'TechNova Solutions', 'Software house building web and mobile products.', 'https://technova.example', 'Approved'),
(@newco, 'New Startup Labs',   'A brand-new startup waiting for admin approval.', 'https://newstartup.example', 'Pending')
ON DUPLICATE KEY UPDATE company_name = VALUES(company_name);

UPDATE company_profiles SET description = 'Software company that hires interns every semester.' WHERE user_id = @demo_c AND description LIKE 'A sample company%';

-- Skill ids by name
SET @html = (SELECT id FROM skills WHERE name='HTML');       SET @css  = (SELECT id FROM skills WHERE name='CSS');
SET @js   = (SELECT id FROM skills WHERE name='JavaScript'); SET @sql_ = (SELECT id FROM skills WHERE name='SQL');
SET @php  = (SELECT id FROM skills WHERE name='PHP');        SET @react = (SELECT id FROM skills WHERE name='React');
SET @mysql_ = (SELECT id FROM skills WHERE name='MySQL');    SET @git  = (SELECT id FROM skills WHERE name='Git');
SET @figma = (SELECT id FROM skills WHERE name='Figma');     SET @ux   = (SELECT id FROM skills WHERE name='UI/UX Design');
SET @python = (SELECT id FROM skills WHERE name='Python');   SET @data = (SELECT id FROM skills WHERE name='Data Analysis');
SET @node = (SELECT id FROM skills WHERE name='Node.js');    SET @team = (SELECT id FROM skills WHERE name='Teamwork');

INSERT IGNORE INTO student_skills (student_id, skill_id) VALUES
(@sara, @html), (@sara, @css), (@sara, @js), (@sara, @react), (@sara, @figma), (@sara, @git),
(@omar, @php), (@omar, @sql_), (@omar, @mysql_), (@omar, @git), (@omar, @python);

-- Jobs (inserted once, matched by company + title). Weights of each job total exactly 100.
INSERT INTO jobs (company_id, title, description, location, job_type, status, deadline)
SELECT x.cid, x.title, x.descr, x.loc, x.jtype, 'Published', DATE_ADD(CURDATE(), INTERVAL x.days DAY) FROM (
  SELECT @demo_c AS cid, 'Front-End Developer Intern' AS title, 'Build responsive pages with HTML, CSS, JavaScript and React. You will work with the design team and ship real features.' AS descr, 'Cairo' AS loc, 'Internship' AS jtype, 45 AS days
  UNION ALL SELECT @demo_c, 'Backend PHP Developer', 'Design and maintain PHP REST APIs and MySQL databases for our products. Git workflow and clean code are expected.', 'Remote', 'Full-time', 60
  UNION ALL SELECT @nova, 'UI/UX Design Intern', 'Create wireframes and prototypes in Figma and collaborate with front-end developers to deliver pixel-perfect screens.', 'Alexandria', 'Internship', 30
  UNION ALL SELECT @nova, 'Data Analyst Trainee', 'Clean and analyse data with Python and SQL, then present insights with simple dashboards to the team.', 'Remote', 'Part-time', 40
) x WHERE NOT EXISTS (SELECT 1 FROM jobs j WHERE j.company_id = x.cid AND j.title = x.title);

SET @j_front = (SELECT id FROM jobs WHERE company_id=@demo_c AND title='Front-End Developer Intern' LIMIT 1);
SET @j_back  = (SELECT id FROM jobs WHERE company_id=@demo_c AND title='Backend PHP Developer' LIMIT 1);
SET @j_ux    = (SELECT id FROM jobs WHERE company_id=@nova   AND title='UI/UX Design Intern' LIMIT 1);
SET @j_data  = (SELECT id FROM jobs WHERE company_id=@nova   AND title='Data Analyst Trainee' LIMIT 1);

INSERT IGNORE INTO job_skills (job_id, skill_id, weight) VALUES
(@j_front, @html, 25), (@j_front, @css, 25), (@j_front, @js, 30), (@j_front, @react, 20),
(@j_back,  @php, 40),  (@j_back,  @mysql_, 30), (@j_back, @sql_, 15), (@j_back, @git, 15),
(@j_ux,    @figma, 40),(@j_ux,    @ux, 40),    (@j_ux,   @css, 20),
(@j_data,  @python, 40),(@j_data, @sql_, 30),  (@j_data, @data, 30);

-- Applications in different statuses so every screen has something to show.
INSERT IGNORE INTO applications (job_id, student_id, status) VALUES
(@j_front, @sara, 'Shortlisted'),
(@j_front, @demo_s, 'Applied'),
(@j_back,  @omar, 'Under Review'),
(@j_ux,    @sara, 'Applied'),
(@j_data,  @omar, 'Applied');
