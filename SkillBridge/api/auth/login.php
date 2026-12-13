<?php
declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

require_http_method('POST');
require_csrf_token();

$data = read_json_input();
$errors = validate_payload($data, [
    'email' => [
        'required' => true,
        'type' => 'email',
        'max' => 190,
    ],
    'password' => [
        'required' => true,
        'type' => 'string',
        'min' => 1,
        'max' => 72,
    ],
]);

if (!empty($errors)) {
    json_error('Validation failed', $errors, 422);
}

$email = strtolower(trim((string) $data['email']));
$password = (string) $data['password'];
if (strlen($password) > 72) {
    json_error('Invalid email or password', [], 401);
}

$pdo = db();
$rateLimitKeys = login_rate_limit_keys($email, auth_client_ip());
assert_login_not_rate_limited($pdo, $rateLimitKeys);

$statement = $pdo->prepare(
    'SELECT id, email, password_hash, role, status, email_verified_at
     FROM users
     WHERE email = :email
     LIMIT 1'
);
$statement->execute([':email' => $email]);
$user = $statement->fetch();

if (!$user || !password_verify($password, (string) $user['password_hash'])) {
    record_login_failure($pdo, $rateLimitKeys);
    // Identical response for unknown accounts and wrong passwords (no account enumeration).
    json_error('Invalid email or password', [], 401);
}

// The password is correct, so only the account owner can see the messages below.
// They let the front-end explain WHY the sign-in is refused (the front-end maps `errors.reason`).
if ($user['status'] !== 'Active') {
    json_error('This account has been disabled. Please contact support.', ['reason' => 'account_disabled'], 403);
}
if ($user['email_verified_at'] === null) {
    json_error('Please verify your email address before signing in.', ['reason' => 'email_not_verified'], 403);
}

clear_login_failure($pdo, $rateLimitKeys[0]);
establish_user_session($user);

json_success('Login successful', [
    'user' => current_user(),
    'profile' => user_profile_summary($pdo, current_user()),
    'csrf_token' => csrf_token(),
]);
