<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_http_method('DELETE');
$user = require_role('Student');
require_csrf_token();
$input = read_json_input();
$id = positive_int_or_null($input['application_id'] ?? $_GET['application_id'] ?? null);
if ($id === null) json_error('A valid application_id is required', [], 422);
$stmt = db()->prepare("DELETE FROM applications WHERE id = :id AND student_id = :student_id AND status IN ('Applied','Under Review')");
$stmt->execute(['id' => $id, 'student_id' => $user['id']]);
if (!$stmt->rowCount()) json_error('Application not found or can no longer be withdrawn', [], 404);
json_success('Application withdrawn successfully');
