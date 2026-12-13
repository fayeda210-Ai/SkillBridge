<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_http_method($_SERVER['REQUEST_METHOD'] === 'PUT' ? 'PUT' : 'GET');
$user = require_role('Student');
$pdo = db();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $stmt = $pdo->prepare('SELECT full_name, university, major, bio, cv_original_name, cv_mime_type, cv_size_bytes, cv_uploaded_at FROM student_profiles WHERE user_id = :id');
    $stmt->execute(['id' => $user['id']]);
    $profile = $stmt->fetch();
    if (!$profile) json_error('Student profile not found', [], 404);
    $skillsStmt = $pdo->prepare('SELECT s.id, s.name FROM student_skills ss JOIN skills s ON s.id = ss.skill_id WHERE ss.student_id = :id ORDER BY s.name');
    $skillsStmt->execute(['id' => $user['id']]);
    $profile['skills'] = $skillsStmt->fetchAll();
    json_success('Student profile retrieved', ['profile' => $profile]);
}

require_csrf_token();
$input = read_json_input();
$errors = validate_payload($input, [
    'full_name' => ['required' => true, 'type' => 'string', 'min' => 2, 'max' => 120],
    'university' => ['type' => 'string', 'max' => 160],
    'major' => ['type' => 'string', 'max' => 160],
    'bio' => ['type' => 'string', 'max' => 5000],
]);
if (array_key_exists('skills', $input) && !is_array($input['skills'])) $errors['skills'] = 'Skills must be an array of skill IDs.';
$skillIds = [];
foreach (($input['skills'] ?? []) as $index => $value) {
    $id = positive_int_or_null($value);
    if ($id === null) $errors['skills.' . $index] = 'Each skill must be a positive integer ID.';
    elseif (in_array($id, $skillIds, true)) $errors['skills.' . $index] = 'Duplicate skill ID.';
    else $skillIds[] = $id;
}
if ($errors) json_error('Validation failed', $errors, 422);

$pdo->beginTransaction();
try {
    $update = $pdo->prepare('UPDATE student_profiles SET full_name = :full_name, university = :university, major = :major, bio = :bio WHERE user_id = :id');
    $update->execute([
        'full_name' => trim($input['full_name']),
        'university' => isset($input['university']) && trim($input['university']) !== '' ? trim($input['university']) : null,
        'major' => isset($input['major']) && trim($input['major']) !== '' ? trim($input['major']) : null,
        'bio' => isset($input['bio']) && trim($input['bio']) !== '' ? trim($input['bio']) : null,
        'id' => $user['id'],
    ]);
    if (array_key_exists('skills', $input)) {
        if ($skillIds) {
            $placeholders = implode(',', array_fill(0, count($skillIds), '?'));
            $check = $pdo->prepare("SELECT id FROM skills WHERE id IN ($placeholders)");
            $check->execute($skillIds);
            if (count($check->fetchAll(PDO::FETCH_COLUMN)) !== count($skillIds)) throw new DomainException('Unknown skill ID');
        }
        $delete = $pdo->prepare('DELETE FROM student_skills WHERE student_id = :id');
        $delete->execute(['id' => $user['id']]);
        $insert = $pdo->prepare('INSERT INTO student_skills (student_id, skill_id) VALUES (:student_id, :skill_id)');
        foreach ($skillIds as $skillId) $insert->execute(['student_id' => $user['id'], 'skill_id' => $skillId]);
    }
    $pdo->commit();
    json_success('Student profile updated');
} catch (DomainException $exception) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    json_error('Invalid skills', ['skills' => 'One or more selected skills do not exist.'], 422);
} catch (Throwable $exception) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    throw $exception;
}
