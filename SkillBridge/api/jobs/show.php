<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_http_method('GET');
$id = positive_int_or_null($_GET['id'] ?? null);
if ($id === null) json_error('A valid job id is required', ['id' => 'Provide a positive integer.'], 422);
$user = null;
$sql = "SELECT j.id, j.company_id, j.title, j.description, j.location, j.job_type, j.status, j.deadline, j.created_at, j.updated_at,
               cp.company_name, cp.description AS company_description, cp.website, cp.approval_status,
               cu.status AS company_status
        FROM jobs j JOIN company_profiles cp ON cp.user_id = j.company_id
        JOIN users cu ON cu.id = j.company_id WHERE j.id = :id";
$stmt = db()->prepare($sql);
$stmt->execute(['id' => $id]);
$job = $stmt->fetch();
if (!$job) json_error('Job not found', [], 404);
// A job is public only when it is Published and its Company account is Active.
$publiclyVisible = $job['status'] === 'Published' && $job['company_status'] === 'Active' && $job['approval_status'] === 'Approved';
// Only restricted jobs need an authenticated identity; refresh it from the database.
if (!$publiclyVisible && current_user() !== null) {
    $user = require_auth();
}
$isOwner = $user && $user['role'] === 'Company' && (int) $user['id'] === (int) $job['company_id'];
$isAdmin = $user && $user['role'] === 'Admin';
if (!$publiclyVisible && !$isOwner && !$isAdmin) json_error('Job not found', [], 404);
$skills = db()->prepare('SELECT s.id, s.name, js.weight FROM job_skills js JOIN skills s ON s.id = js.skill_id WHERE js.job_id = :id ORDER BY s.name');
$skills->execute(['id' => $id]);
$job['skills'] = array_map(
    static fn(array $skill): array => ['id' => (int) $skill['id'], 'name' => $skill['name'], 'weight' => (float) $skill['weight']],
    $skills->fetchAll()
);
unset($job['company_id'], $job['company_status']);
json_success('Job retrieved', ['job' => $job]);
