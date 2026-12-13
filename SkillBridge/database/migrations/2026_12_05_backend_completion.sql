-- SkillBridge backend completion features. Run once after the existing schema.
USE skillbridge;

ALTER TABLE users ADD COLUMN email_verified_at DATETIME NULL AFTER status;
UPDATE users SET email_verified_at = created_at WHERE email_verified_at IS NULL;
ALTER TABLE company_profiles ADD COLUMN approval_status ENUM('Pending','Approved','Rejected') NOT NULL DEFAULT 'Pending' AFTER website;
-- Preserve access for companies that existed before this feature was introduced.
UPDATE company_profiles SET approval_status = 'Approved';

CREATE TABLE IF NOT EXISTS account_action_tokens (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  purpose ENUM('email_verification','password_reset') NOT NULL,
  expires_at DATETIME NOT NULL,
  consumed_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id), UNIQUE KEY uq_account_action_token_hash (token_hash),
  KEY idx_account_action_user_purpose (user_id, purpose, expires_at),
  CONSTRAINT fk_account_action_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
