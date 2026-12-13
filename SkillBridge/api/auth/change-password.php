<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_http_method('POST');
$user = require_auth();
require_csrf_token();
$input = read_json_input();
$current = (string) ($input['current_password'] ?? '');
$new = (string) ($input['new_password'] ?? '');
if (strlen($new) < 8 || strlen($new) > 72) json_error('New password must be between 8 and 72 bytes', [], 422);
$stmt = db()->prepare('SELECT password_hash FROM users WHERE id = :id');
$stmt->execute(['id' => $user['id']]);
$hash = $stmt->fetchColumn();
if (!$hash || !password_verify($current, (string) $hash)) json_error('Current password is incorrect', [], 422);
db()->prepare('UPDATE users SET password_hash = :hash WHERE id = :id')->execute(['hash' => password_hash($new, PASSWORD_DEFAULT), 'id' => $user['id']]);
// Rotate session identifier and invalidate outstanding reset links.
session_regenerate_id(true);
db()->prepare("UPDATE account_action_tokens SET consumed_at = UTC_TIMESTAMP() WHERE user_id = :id AND purpose = 'password_reset' AND consumed_at IS NULL")->execute(['id' => $user['id']]);
json_success('Password changed successfully');
