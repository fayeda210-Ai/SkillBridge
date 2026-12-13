<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_http_method('GET');
$user = require_role('Student', 'Company', 'Admin');
$studentId = filter_input(INPUT_GET, 'student_id', FILTER_VALIDATE_INT);
if (!$studentId || $studentId < 1) json_error('A valid student_id is required.', [], 422);

$pdo = db();

// Authorize before looking up CV metadata so callers cannot infer whether
// another student's CV exists by comparing 403 and 404 responses.
if ($user['role'] === 'Student' && (int) $user['id'] !== $studentId) {
    json_error('You are not allowed to access this CV.', [], 403);
}
if ($user['role'] === 'Company') {
    $permission = $pdo->prepare("SELECT 1 FROM applications a JOIN jobs j ON j.id = a.job_id JOIN users su ON su.id = a.student_id AND su.status = 'Active' WHERE a.student_id = :student_id AND j.company_id = :company_id LIMIT 1");
    $permission->execute(['student_id' => $studentId, 'company_id' => $user['id']]);
    if (!$permission->fetchColumn()) json_error('You are not allowed to access this CV.', [], 403);
}

$stmt = $pdo->prepare('SELECT sp.cv_storage_name, sp.cv_original_name, sp.cv_mime_type FROM student_profiles sp WHERE sp.user_id = :student_id');
$stmt->execute(['student_id' => $studentId]);
$cv = $stmt->fetch();
if (!$cv || !$cv['cv_storage_name']) json_error('CV not found.', [], 404);

$storageName = (string) $cv['cv_storage_name'];
if (!preg_match('/^[a-f0-9]{48}\.(pdf|doc|docx)$/', $storageName)) json_error('Stored CV reference is invalid.', [], 500);
$allowedMimes = ['application/pdf', 'application/msword', 'application/x-ole-storage', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/zip'];
if (!in_array((string) $cv['cv_mime_type'], $allowedMimes, true)) json_error('Stored CV type is invalid.', [], 500);
$path = dirname(__DIR__, 2) . '/storage/cvs/' . $storageName;
if (!is_file($path) || !is_readable($path)) json_error('CV file is unavailable.', [], 404);
$downloadName = str_replace(["\r", "\n", '"'], ['', '', ''], (string) $cv['cv_original_name']);
header_remove('Content-Type');
header('Content-Type: ' . (string) $cv['cv_mime_type']);
header('Content-Length: ' . (string) filesize($path));
header("Content-Disposition: attachment; filename*=UTF-8''" . rawurlencode($downloadName));
header('X-Content-Type-Options: nosniff');
header('Cache-Control: private, no-store');
readfile($path);
exit;
