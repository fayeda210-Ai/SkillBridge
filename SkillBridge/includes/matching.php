<?php
declare(strict_types=1);

/** Calculate a weighted skill match score (0..100) for a student and job. */
function calculate_match_score(PDO $pdo, int $studentId, int $jobId): array
{
    $stmt = $pdo->prepare(
        'SELECT s.id, s.name, js.weight,
                CASE WHEN ss.skill_id IS NULL THEN 0 ELSE 1 END AS matched
         FROM job_skills js
         JOIN skills s ON s.id = js.skill_id
         LEFT JOIN student_skills ss ON ss.skill_id = js.skill_id AND ss.student_id = :student_id
         WHERE js.job_id = :job_id
         ORDER BY s.name'
    );
    $stmt->execute(['student_id' => $studentId, 'job_id' => $jobId]);
    $rows = $stmt->fetchAll();

    $score = 0.0;
    $matchedSkills = [];
    $missingSkills = [];
    foreach ($rows as $row) {
        $item = ['id' => (int) $row['id'], 'name' => $row['name'], 'weight' => (float) $row['weight']];
        if ((int) $row['matched'] === 1) {
            $score += (float) $row['weight'];
            $matchedSkills[] = $item;
        } else {
            $missingSkills[] = $item;
        }
    }

    return [
        'score' => round($score, 2),
        'matched_skills' => $matchedSkills,
        'missing_skills' => $missingSkills,
        'total_required_skills' => count($rows),
    ];
}
