-- Run this in HeidiSQL if login gets "Too many login attempts" or you want to clean temporary tokens before the presentation.
USE skillbridge;
TRUNCATE TABLE auth_login_attempts;
DELETE FROM account_action_tokens WHERE consumed_at IS NOT NULL OR expires_at < UTC_TIMESTAMP();
