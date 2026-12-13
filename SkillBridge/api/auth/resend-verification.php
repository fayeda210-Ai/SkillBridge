<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_http_method('POST');
$input = read_json_input();
if (!filter_var($input['email'] ?? null, FILTER_VALIDATE_EMAIL)) json_error('A valid email is required', [], 422);
$pdo = db();
$stmt = $pdo->prepare('SELECT id, email, email_verified_at FROM users WHERE email = :email LIMIT 1');
$stmt->execute(['email' => strtolower(trim((string) $input['email']))]);
$user = $stmt->fetch();
// Deliberately identical response to prevent account enumeration.
if ($user && $user['email_verified_at'] === null) {
    $token = create_account_action_token($pdo, (int) $user['id'], 'email_verification', 86400);
    $url = account_action_url('email_verification', $token);
    send_account_action_email((string) $user['email'], 'Verify your SkillBridge email', $url, 'email_verification', $token);
}
json_success('If the account requires verification, an email will be sent.');
