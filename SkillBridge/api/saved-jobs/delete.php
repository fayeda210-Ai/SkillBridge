<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_http_method('DELETE');
$user = require_role('Student');
require_csrf_token();
$input = read_json_input();
$id = positive_int_or_null($input['job_id'] ?? $_GET['job_id'] ?? null);
if ($id === null) json_error('A valid job_id is required', [], 422);

// Ownership is part of the WHERE clause: a student can only remove their own bookmarks.
$stmt = db()->prepare('DELETE FROM saved_jobs WHERE student_id = :student_id AND job_id = :job_id');
$stmt->execute(['student_id' => $user['id'], 'job_id' => $id]);
if (!$stmt->rowCount()) json_error('This job is not in your saved jobs', [], 404);

json_success('Job removed from saved jobs', ['job_id' => $id, 'saved' => false]);
