<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_http_method('GET');
require_role('Admin');
$pdo = db();
$counts = [];
foreach ([
    'users' => 'SELECT COUNT(*) FROM users',
    'students' => "SELECT COUNT(*) FROM users WHERE role = 'Student'",
    'companies' => "SELECT COUNT(*) FROM users WHERE role = 'Company'",
    'jobs' => 'SELECT COUNT(*) FROM jobs',
    'published_jobs' => "SELECT COUNT(*) FROM jobs WHERE status = 'Published'",
    'applications' => 'SELECT COUNT(*) FROM applications',
    'pending_companies' => "SELECT COUNT(*) FROM company_profiles WHERE approval_status = 'Pending'",
    'disabled_users' => "SELECT COUNT(*) FROM users WHERE status = 'Disabled'",
] as $key => $sql) {
    $counts[$key] = (int) $pdo->query($sql)->fetchColumn();
}
json_success('Admin dashboard statistics retrieved', ['statistics' => $counts]);
