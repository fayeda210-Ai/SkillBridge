<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_http_method('DELETE');
$user = require_auth();
require_csrf_token();
$input = read_json_input();
$confirm = (string) ($input['password'] ?? '');
$stmt = db()->prepare('SELECT password_hash, role FROM users WHERE id = :id');
$stmt->execute(['id' => $user['id']]);
$row = $stmt->fetch();
if (!$row || !password_verify($confirm, (string) $row['password_hash'])) json_error('Password confirmation failed', [], 422);
$pdo = db();
if ($row['role'] === 'Admin') {
    $admins = (int) $pdo->query("SELECT COUNT(*) FROM users WHERE role = 'Admin' AND status = 'Active'")->fetchColumn();
    if ($admins <= 1) json_error('The last active administrator cannot delete their account', [], 409);
}
$pdo->beginTransaction();
try {
    if ($row['role'] === 'Student') {
        $pdo->prepare('DELETE FROM applications WHERE student_id = :id')->execute(['id' => $user['id']]);
        $cv = $pdo->prepare('SELECT cv_storage_name FROM student_profiles WHERE user_id = :id'); $cv->execute(['id' => $user['id']]); $name = $cv->fetchColumn();
        $pdo->prepare('DELETE FROM student_profiles WHERE user_id = :id')->execute(['id' => $user['id']]);
        if (is_string($name) && preg_match('/^[a-f0-9]{48}\.(pdf|doc|docx)$/', $name)) { $path = dirname(__DIR__, 2) . '/storage/cvs/' . $name; if (is_file($path)) @unlink($path); }
    } elseif ($row['role'] === 'Company') {
        $pdo->prepare('DELETE a FROM applications a JOIN jobs j ON j.id = a.job_id WHERE j.company_id = :id')->execute(['id' => $user['id']]);
        $pdo->prepare('DELETE js FROM job_skills js JOIN jobs j ON j.id = js.job_id WHERE j.company_id = :id')->execute(['id' => $user['id']]);
        $pdo->prepare('DELETE FROM jobs WHERE company_id = :id')->execute(['id' => $user['id']]);
        $pdo->prepare('DELETE FROM company_profiles WHERE user_id = :id')->execute(['id' => $user['id']]);
    }
    $pdo->prepare('DELETE FROM users WHERE id = :id')->execute(['id' => $user['id']]);
    $pdo->commit();
} catch (Throwable $e) { if ($pdo->inTransaction()) $pdo->rollBack(); throw $e; }
destroy_user_session();
json_success('Account and associated personal data deleted');
