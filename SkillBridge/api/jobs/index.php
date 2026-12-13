<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_http_method('GET');

$page = max(1, (int) ($_GET['page'] ?? 1));
$perPage = min(50, max(1, (int) ($_GET['per_page'] ?? 10)));
$offset = ($page - 1) * $perPage;
$keyword = trim((string) ($_GET['q'] ?? ''));
$location = trim((string) ($_GET['location'] ?? ''));
$type = trim((string) ($_GET['job_type'] ?? ''));
$where = ["j.status = 'Published'", '(j.deadline IS NULL OR j.deadline >= CURDATE())'];
$params = [];
if ($keyword !== '') {
    $where[] = '(j.title LIKE :q_title OR j.description LIKE :q_description OR cp.company_name LIKE :q_company)';
    $like = '%' . $keyword . '%';
    $params['q_title'] = $like;
    $params['q_description'] = $like;
    $params['q_company'] = $like;
}
if ($location !== '') {
    $where[] = 'j.location LIKE :location';
    $params['location'] = '%' . $location . '%';
}
if ($type !== '') {
    $where[] = 'j.job_type = :job_type';
    $params['job_type'] = $type;
}
$viewer = null;
if (current_user() !== null) {
    $candidate = require_auth();
    if ($candidate['role'] === 'Student') $viewer = $candidate;
}
$whereSql = implode(' AND ', $where);
$count = db()->prepare("SELECT COUNT(*) FROM jobs j JOIN company_profiles cp ON cp.user_id = j.company_id AND cp.approval_status = 'Approved' JOIN users cu ON cu.id = j.company_id AND cu.status = 'Active' WHERE $whereSql");
$count->execute($params);
$total = (int) $count->fetchColumn();
$sql = "SELECT j.id, j.title, j.description, j.location, j.job_type, j.deadline, j.created_at,
               cp.company_name,
               (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) AS applications_count,
               (SELECT JSON_ARRAYAGG(JSON_OBJECT('id', s.id, 'name', s.name, 'weight', js.weight)) FROM job_skills js JOIN skills s ON s.id = js.skill_id WHERE js.job_id = j.id) AS skills_json
        FROM jobs j JOIN company_profiles cp ON cp.user_id = j.company_id AND cp.approval_status = 'Approved' JOIN users cu ON cu.id = j.company_id AND cu.status = 'Active'
        WHERE $whereSql ORDER BY j.created_at DESC LIMIT :limit OFFSET :offset";
$stmt = db()->prepare($sql);
foreach ($params as $key => $value) $stmt->bindValue(':' . $key, $value, PDO::PARAM_STR);
$stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
$stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
$stmt->execute();
$jobs = $stmt->fetchAll();
foreach ($jobs as &$job) {
    $decoded = $job['skills_json'] !== null ? json_decode((string) $job['skills_json'], true) : [];
    $job['skills'] = is_array($decoded) ? $decoded : [];
    unset($job['skills_json']);
    if ($viewer !== null) {
        require_once dirname(__DIR__, 2) . '/includes/matching.php';
        $match = calculate_match_score(db(), (int) $viewer['id'], (int) $job['id']);
        $job['match_score'] = $match['score'];
        $job['match_details'] = $match;
    }
}
unset($job);
json_success('Jobs retrieved', [
    'jobs' => $jobs,
    'pagination' => ['page' => $page, 'per_page' => $perPage, 'total' => $total, 'pages' => (int) ceil($total / $perPage)],
]);
