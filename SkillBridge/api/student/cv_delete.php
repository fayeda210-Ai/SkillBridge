<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_http_method('DELETE');
$user = require_role('Student');
require_csrf_token();
$pdo = db();
$stmt = $pdo->prepare('SELECT cv_storage_name FROM student_profiles WHERE user_id = :id FOR UPDATE');
$stmt->execute(['id' => $user['id']]);
$name = $stmt->fetchColumn();
if (!$name) json_error('No CV is currently stored', [], 404);
$pdo->prepare('UPDATE student_profiles SET cv_storage_name = NULL, cv_original_name = NULL, cv_mime_type = NULL, cv_size_bytes = NULL, cv_uploaded_at = NULL WHERE user_id = :id')->execute(['id' => $user['id']]);
if (is_string($name) && preg_match('/^[a-f0-9]{48}\.(pdf|doc|docx)$/', $name)) { $path = dirname(__DIR__, 2) . '/storage/cvs/' . $name; if (is_file($path)) @unlink($path); }
json_success('CV deleted successfully');
