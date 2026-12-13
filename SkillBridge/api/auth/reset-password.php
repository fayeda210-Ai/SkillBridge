<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_http_method('POST');
$input = read_json_input();
$token = (string) ($input['token'] ?? '');
$password = (string) ($input['password'] ?? '');
if (!preg_match('/^[a-f0-9]{64}$/', $token)) json_error('Invalid or expired reset token', [], 400);
if (strlen($password) < 8 || strlen($password) > 72) json_error('Password must be between 8 and 72 bytes', ['password' => 'Invalid password length'], 422);
$pdo = db();
$pdo->beginTransaction();
try {
    $stmt = $pdo->prepare("SELECT id, user_id FROM account_action_tokens WHERE token_hash = :hash AND purpose = 'password_reset' AND consumed_at IS NULL AND expires_at > UTC_TIMESTAMP() FOR UPDATE");
    $stmt->execute(['hash' => hash('sha256', $token)]);
    $row = $stmt->fetch();
    if (!$row) { $pdo->rollBack(); json_error('Invalid or expired reset token', [], 400); }
    $pdo->prepare('UPDATE users SET password_hash = :hash WHERE id = :id')->execute(['hash' => password_hash($password, PASSWORD_DEFAULT), 'id' => $row['user_id']]);
    $pdo->prepare('UPDATE account_action_tokens SET consumed_at = UTC_TIMESTAMP() WHERE user_id = :id AND purpose = \'password_reset\' AND consumed_at IS NULL')->execute(['id' => $row['user_id']]);
    $pdo->commit();
} catch (Throwable $e) { if ($pdo->inTransaction()) $pdo->rollBack(); throw $e; }
json_success('Password reset successfully. Please sign in again.');
