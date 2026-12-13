<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_http_method('POST');
$input = read_json_input();
if (!filter_var($input['email'] ?? null, FILTER_VALIDATE_EMAIL)) json_error('A valid email is required', [], 422);
$pdo = db();
$stmt = $pdo->prepare('SELECT id, email FROM users WHERE email = :email AND status = \'Active\' LIMIT 1');
$stmt->execute(['email' => strtolower(trim((string) $input['email']))]);
$user = $stmt->fetch();
if ($user) {
    $token = create_account_action_token($pdo, (int) $user['id'], 'password_reset', 3600);
    $url = account_action_url('password_reset', $token);
    send_account_action_email((string) $user['email'], 'Reset your SkillBridge password', $url, 'password_reset', $token);
}
json_success('If an eligible account exists, password reset instructions will be sent.');
