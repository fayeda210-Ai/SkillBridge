<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_http_method('POST');
require_csrf_token();
$input = read_json_input();

// Honeypot: real visitors never see or fill the hidden "website" field, bots usually do.
if (isset($input['website']) && trim((string) $input['website']) !== '') {
    json_error('Your message could not be sent.', [], 422);
}

$errors = validate_payload($input, [
    'name' => ['required' => true, 'type' => 'string', 'min' => 2, 'max' => 120],
    'email' => ['required' => true, 'type' => 'email', 'max' => 190],
    'subject' => ['required' => true, 'type' => 'string', 'min' => 3, 'max' => 190],
    'message' => ['required' => true, 'type' => 'string', 'min' => 10, 'max' => 5000],
]);
if ($errors) json_error('Validation failed', $errors, 422);

$name = trim((string) $input['name']);
$email = strtolower(trim((string) $input['email']));
$subject = trim((string) $input['subject']);
$message = trim((string) $input['message']);

// Spam protection: at most 5 messages per hour from one client address (only a hash of the address is stored)
// and the same text from the same address is accepted only once per hour.
$ipHash = hash('sha256', 'contact|' . auth_client_ip());
$pdo = db();
$recent = $pdo->prepare('SELECT COUNT(*) FROM contact_messages WHERE ip_hash = :ip AND created_at > DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 HOUR)');
$recent->execute(['ip' => $ipHash]);
if ((int) $recent->fetchColumn() >= 5) {
    json_error('Too many messages. Please try again later.', [], 429);
}
$dup = $pdo->prepare('SELECT 1 FROM contact_messages WHERE ip_hash = :ip AND message = :message AND created_at > DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 HOUR) LIMIT 1');
$dup->execute(['ip' => $ipHash, 'message' => $message]);
if ($dup->fetchColumn()) {
    json_error('This message was already sent.', [], 429);
}

$user = current_user();
$stmt = $pdo->prepare(
    'INSERT INTO contact_messages (user_id, name, email, subject, message, ip_hash, created_at)
     VALUES (:user_id, :name, :email, :subject, :message, :ip_hash, UTC_TIMESTAMP())'
);
$stmt->execute([
    'user_id' => $user !== null ? (int) $user['id'] : null,
    'name' => $name,
    'email' => $email,
    'subject' => $subject,
    'message' => $message,
    'ip_hash' => $ipHash,
]);

// Success is reported only after the INSERT above succeeded (any failure throws -> HTTP 500).
json_success('Message sent successfully', ['message_id' => (int) $pdo->lastInsertId()], 201);
