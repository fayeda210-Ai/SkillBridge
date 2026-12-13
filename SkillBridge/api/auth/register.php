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
        'min' => 8,
        'max' => 72,
    ],
    'role' => [
        'required' => true,
        'type' => 'enum',
        'values' => ['Student', 'Company'],
    ],
]);

if (!empty($errors)) {
    json_error('Validation failed', $errors, 422);
}

$email = strtolower(trim((string) $data['email']));
$password = (string) $data['password'];
if (strlen($password) > 72) {
    json_error('Validation failed', ['password' => 'Password must not exceed 72 bytes.'], 422);
}
$role = (string) $data['role'];

if ($role === 'Student') {
    $profileErrors = validate_payload($data, [
        'full_name' => [
            'required' => true,
            'type' => 'string',
            'min' => 2,
            'max' => 120,
        ],
        'university' => [
            'required' => false,
            'type' => 'string',
            'max' => 160,
        ],
        'major' => [
            'required' => false,
            'type' => 'string',
            'max' => 160,
        ],
    ]);
} else {
    $profileErrors = validate_payload($data, [
        'company_name' => [
            'required' => true,
            'type' => 'string',
            'min' => 2,
            'max' => 180,
        ],
        'website' => [
            'required' => false,
            'type' => 'string',
            'max' => 255,
        ],
    ]);

    if (!empty($data['website']) && !is_http_url($data['website'])) {
        $profileErrors['website'] = 'Enter a valid HTTP or HTTPS URL.';
    }
}

if (!empty($profileErrors)) {
    json_error('Validation failed', $profileErrors, 422);
}

try {
    $pdo = db();
    $pdo->beginTransaction();

    $statement = $pdo->prepare(
        'INSERT INTO users (email, password_hash, role, status)
         VALUES (:email, :password_hash, :role, \'Active\')'
    );
    $statement->execute([
        ':email' => $email,
        ':password_hash' => password_hash($password, PASSWORD_DEFAULT),
        ':role' => $role,
    ]);

    $userId = (int) $pdo->lastInsertId();

    if ($role === 'Student') {
        $profile = $pdo->prepare(
            'INSERT INTO student_profiles (user_id, full_name, university, major)
             VALUES (:user_id, :full_name, :university, :major)'
        );
        $profile->execute([
            ':user_id' => $userId,
            ':full_name' => trim((string) $data['full_name']),
            ':university' => isset($data['university']) ? trim((string) $data['university']) : null,
            ':major' => isset($data['major']) ? trim((string) $data['major']) : null,
        ]);
    } else {
        $profile = $pdo->prepare(
            'INSERT INTO company_profiles (user_id, company_name, website, approval_status)
             VALUES (:user_id, :company_name, :website, \'Pending\')'
        );
        $profile->execute([
            ':user_id' => $userId,
            ':company_name' => trim((string) $data['company_name']),
            ':website' => isset($data['website']) && trim((string) $data['website']) !== ''
                ? trim((string) $data['website'])
                : null,
        ]);
    }

    $token = create_account_action_token($pdo, $userId, 'email_verification', 86400);
    $pdo->commit();
    $verificationUrl = account_action_url('email_verification', $token);
    $mailSent = send_account_action_email($email, 'Verify your SkillBridge email', $verificationUrl, 'email_verification', $token);

    json_success('Account created. Verify your email before signing in.', [
        'user_id' => $userId,
        'email_verification_email_sent' => $mailSent,
        'mail_mode' => is_demo_mail_mode() ? 'demo' : 'mail',
        'company_approval_status' => $role === 'Company' ? 'Pending' : null,
    ], 201);
} catch (PDOException $exception) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }

    if ($exception->getCode() === '23000') {
        json_error('Email is already registered', [
            'email' => 'This email is already in use.',
        ], 409);
    }

    throw $exception;
}
