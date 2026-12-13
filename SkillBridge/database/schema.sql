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
