<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_http_method('PATCH');
$user = require_role('Company', 'Admin');
require_csrf_token();
$input = read_json_input();
$errors = validate_payload($input, [
    'application_id' => ['required' => true, 'type' => 'integer', 'min_value' => 1],
    'status' => ['required' => true, 'type' => 'enum', 'values' => ['Under Review', 'Shortlisted', 'Accepted', 'Rejected']],
]);
if ($errors) json_error('Validation failed', $errors, 422);
$pdo = db();
$sql = 'SELECT a.id, j.company_id FROM applications a JOIN jobs j ON j.id = a.job_id WHERE a.id = :id';
$stmt = $pdo->prepare($sql);
$stmt->execute(['id' => (int) $input['application_id']]);
$row = $stmt->fetch();
if (!$row) json_error('Application not found', [], 404);
if ($user['role'] === 'Company' && (int) $row['company_id'] !== (int) $user['id']) json_error('You cannot update this application', [], 403);
$update = $pdo->prepare('UPDATE applications SET status = :status WHERE id = :id');
$update->execute(['status' => $input['status'], 'id' => (int) $input['application_id']]);
json_success('Application status updated', ['application_id' => (int) $input['application_id'], 'status' => $input['status']]);
