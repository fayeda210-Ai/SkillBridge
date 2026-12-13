<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_http_method('POST');
$user = require_role('Company');
require_csrf_token();
$input = read_json_input();
$errors = validate_payload($input, [
    'title' => ['required' => true, 'type' => 'string', 'min' => 3, 'max' => 180],
    'description' => ['required' => true, 'type' => 'string', 'min' => 20],
    'location' => ['type' => 'string', 'max' => 180],
    'job_type' => ['type' => 'enum', 'values' => SKILLBRIDGE_JOB_TYPES],
    'deadline' => ['type' => 'string', 'max' => 10],
]);
if (!isset($input['skills']) || !is_array($input['skills']) || count($input['skills']) === 0) $errors['skills'] = 'At least one skill with a weight is required.';
$skills = [];
$totalWeight = 0.0;
if (isset($input['skills']) && is_array($input['skills'])) {
    foreach ($input['skills'] as $i => $item) {
        if (!is_array($item) || positive_int_or_null($item['skill_id'] ?? null) === null || !isset($item['weight']) || !is_numeric($item['weight'])) {
            $errors['skills.' . $i] = 'Each skill needs a valid skill_id and numeric weight.'; continue;
        }
        $skillId = (int) $item['skill_id']; $weight = round((float) $item['weight'], 2);
        if ($weight <= 0 || $weight > 100) $errors['skills.' . $i . '.weight'] = 'Weight must be greater than 0 and at most 100.';
        if (isset($skills[$skillId])) $errors['skills.' . $i] = 'Duplicate skill.';
        $skills[$skillId] = $weight; $totalWeight += $weight;
    }
}
if (abs($totalWeight - 100.0) > 0.001) $errors['skills_total'] = 'Skill weights must total exactly 100.';
if (!empty($input['deadline'])) {
    $date = DateTime::createFromFormat('!Y-m-d', (string) $input['deadline']);
    if (!$date || $date->format('Y-m-d') !== $input['deadline']) $errors['deadline'] = 'Use YYYY-MM-DD format.';
}
if ($errors) json_error('Validation failed', $errors, 422);
$pdo = db();
$pdo->beginTransaction();
try {
    $stmt = $pdo->prepare("INSERT INTO jobs (company_id, title, description, location, job_type, status, deadline) VALUES (:company_id, :title, :description, :location, :job_type, 'Closed', :deadline)");
    $stmt->execute([
        'company_id' => $user['id'], 'title' => trim($input['title']), 'description' => trim($input['description']),
        'location' => isset($input['location']) ? trim($input['location']) : null,
        'job_type' => isset($input['job_type']) ? trim($input['job_type']) : null,
        'deadline' => !empty($input['deadline']) ? $input['deadline'] : null,
    ]);
    $jobId = (int) $pdo->lastInsertId();
    $skillCheck = $pdo->prepare('SELECT id FROM skills WHERE id = :id');
    $insertSkill = $pdo->prepare('INSERT INTO job_skills (job_id, skill_id, weight) VALUES (:job_id, :skill_id, :weight)');
    foreach ($skills as $skillId => $weight) {
        $skillCheck->execute(['id' => $skillId]);
        if (!$skillCheck->fetchColumn()) throw new DomainException('Unknown skill id: ' . $skillId);
        $insertSkill->execute(['job_id' => $jobId, 'skill_id' => $skillId, 'weight' => number_format($weight, 2, '.', '')]);
    }
    $pdo->commit();
    json_success('Job created as Closed. Publish it after review.', ['job_id' => $jobId, 'status' => 'Closed'], 201);
} catch (DomainException $exception) {
    $pdo->rollBack();
    json_error('Invalid skill selection', ['skills' => 'One or more selected skills do not exist.'], 422);
} catch (Throwable $exception) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    throw $exception;
}
