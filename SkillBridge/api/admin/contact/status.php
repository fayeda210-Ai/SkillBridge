<?php
declare(strict_types=1);
require_once dirname(__DIR__, 3) . '/includes/bootstrap.php';
require_http_method('PATCH');
require_role('Admin');
require_csrf_token();
$input = read_json_input();
$errors = validate_payload($input, [
    'message_id' => ['required' => true, 'type' => 'integer', 'min_value' => 1],
    'is_read' => ['required' => true, 'type' => 'boolean'],
]);
if ($errors) json_error('Validation failed', $errors, 422);

$id = (int) $input['message_id'];
$read = in_array($input['is_read'], [true, 1, '1'], true) ? 1 : 0;
$pdo = db();
$check = $pdo->prepare('SELECT id FROM contact_messages WHERE id = :id');
$check->execute(['id' => $id]);
if (!$check->fetchColumn()) json_error('Message not found', [], 404);

$pdo->prepare('UPDATE contact_messages SET is_read = :read WHERE id = :id')->execute(['read' => $read, 'id' => $id]);
json_success('Message updated', ['message_id' => $id, 'is_read' => (bool) $read]);
