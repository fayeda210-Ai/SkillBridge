<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_http_method('PATCH');
$user = require_role('Company');
require_csrf_token();
$input = read_json_input();

$rules = [
    'job_id' => ['required' => true, 'type' => 'integer', 'min_value' => 1],
    'title' => ['type' => 'string', 'min' => 3, 'max' => 180],
    'description' => ['type' => 'string', 'min' => 20],
    'location' => ['type' => 'string', 'max' => 180],
    'job_type' => ['type' => 'enum', 'values' => SKILLBRIDGE_JOB_TYPES],
    'deadline' => ['type' => 'string', 'max' => 10],
];
$errors = validate_payload($input, $rules);
foreach (['title', 'description'] as $requiredWhenPresent) {
    if (array_key_exists($requiredWhenPresent, $input) && (!is_string($input[$requiredWhenPresent]) || trim($input[$requiredWhenPresent]) === '')) {
        $errors[$requiredWhenPresent] = 'This field cannot be empty.';
    }
}
$editableFields = ['title', 'description', 'location', 'job_type', 'deadline', 'skills'];
$hasEditableField = false;
foreach ($editableFields as $field) {
    if (array_key_exists($field, $input)) { $hasEditableField = true; break; }
}
if (!$hasEditableField) $errors['body'] = 'Provide at least one field to update.';

if (array_key_exists('deadline', $input) && $input['deadline'] !== null && $input['deadline'] !== '') {
    if (!is_string($input['deadline'])) {
        $errors['deadline'] = 'Use YYYY-MM-DD format.';
    } else {
        $date = DateTime::createFromFormat('!Y-m-d', $input['deadline']);
        if (!$date || $date->format('Y-m-d') !== $input['deadline']) $errors['deadline'] = 'Use YYYY-MM-DD format.';
    }
}

$skills = null;
if (array_key_exists('skills', $input)) {
    if (!is_array($input['skills']) || count($input['skills']) === 0) {
        $errors['skills'] = 'At least one skill with a weight is required.';
    } else {
        $skills = [];
        $totalWeight = 0.0;
        foreach ($input['skills'] as $i => $item) {
            if (!is_array($item) || positive_int_or_null($item['skill_id'] ?? null) === null || !isset($item['weight']) || !is_numeric($item['weight'])) {
                $errors['skills.' . $i] = 'Each skill needs a valid skill_id and numeric weight.';
                continue;
            }
            $skillId = (int) $item['skill_id'];
            $weight = round((float) $item['weight'], 2);
            if ($weight <= 0 || $weight > 100) $errors['skills.' . $i . '.weight'] = 'Weight must be greater than 0 and at most 100.';
            if (isset($skills[$skillId])) $errors['skills.' . $i] = 'Duplicate skill.';
            $skills[$skillId] = $weight;
            $totalWeight += $weight;
        }
        if (abs($totalWeight - 100.0) > 0.001) $errors['skills_total'] = 'Skill weights must total exactly 100.';
    }
}
if ($errors) json_error('Validation failed', $errors, 422);

$pdo = db();
$jobStmt = $pdo->prepare('SELECT id, company_id FROM jobs WHERE id = :id');
$jobStmt->execute(['id' => (int) $input['job_id']]);
$job = $jobStmt->fetch();
if (!$job) json_error('Job not found', [], 404);
if ((int) $job['company_id'] !== (int) $user['id']) json_error('You cannot modify this job', [], 403);

$columns = [];
$params = ['id' => (int) $input['job_id']];
foreach (['title', 'description', 'location', 'job_type', 'deadline'] as $field) {
    if (array_key_exists($field, $input)) {
        $columns[] = $field . ' = :' . $field;
        $value = $input[$field];
        $params[$field] = ($field === 'deadline' && ($value === null || trim((string) $value) === '')) ? null : (is_string($value) ? trim($value) : $value);
    }
}

$pdo->beginTransaction();
try {
    if ($columns) {
        $update = $pdo->prepare('UPDATE jobs SET ' . implode(', ', $columns) . ' WHERE id = :id');
        $update->execute($params);
    }
    if ($skills !== null) {
        $check = $pdo->prepare('SELECT id FROM skills WHERE id = :id');
        foreach ($skills as $skillId => $_weight) {
            $check->execute(['id' => $skillId]);
            if (!$check->fetchColumn()) throw new DomainException('Unknown skill id');
        }
        $delete = $pdo->prepare('DELETE FROM job_skills WHERE job_id = :job_id');
        $delete->execute(['job_id' => (int) $input['job_id']]);
        $insert = $pdo->prepare('INSERT INTO job_skills (job_id, skill_id, weight) VALUES (:job_id, :skill_id, :weight)');
        foreach ($skills as $skillId => $weight) {
            $insert->execute(['job_id' => (int) $input['job_id'], 'skill_id' => $skillId, 'weight' => number_format($weight, 2, '.', '')]);
        }
    }
    $pdo->commit();
    json_success('Job updated', ['job_id' => (int) $input['job_id']]);
} catch (DomainException $exception) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    json_error('Invalid skill selection', ['skills' => 'One or more selected skills do not exist.'], 422);
} catch (Throwable $exception) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    throw $exception;
}
