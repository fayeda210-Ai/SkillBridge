<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_http_method('GET');
require_role('Admin');
$type = strtolower(trim((string) ($_GET['type'] ?? '')));
$queries = [
    'users' => ['filename' => 'skillbridge-users.xml', 'sql' => 'SELECT id, email, role, status, created_at FROM users ORDER BY id'],
    'jobs' => ['filename' => 'skillbridge-jobs.xml', 'sql' => 'SELECT j.id, j.company_id, cp.company_name, j.title, j.description, j.location, j.job_type, j.status, j.deadline, j.created_at FROM jobs j JOIN company_profiles cp ON cp.user_id = j.company_id ORDER BY j.id'],
    'applications' => ['filename' => 'skillbridge-applications.xml', 'sql' => 'SELECT a.id, a.job_id, j.title AS job_title, a.student_id, sp.full_name AS student_name, a.status, a.applied_at, a.updated_at FROM applications a JOIN jobs j ON j.id = a.job_id JOIN student_profiles sp ON sp.user_id = a.student_id ORDER BY a.id'],
];
if (!isset($queries[$type])) json_error('Choose export type: users, jobs or applications.', [], 422);
$rows = db()->query($queries[$type]['sql'])->fetchAll();
$xml = new XMLWriter();
$xml->openMemory();
$xml->startDocument('1.0', 'UTF-8');
$xml->setIndent(true);
$xml->startElement('skillbridge_export');
$xml->writeAttribute('type', $type);
$xml->writeAttribute('generated_at', gmdate('c'));
foreach ($rows as $row) {
    $xml->startElement(rtrim($type, 's'));
    foreach ($row as $field => $value) {
        $xml->writeElement((string) $field, $value === null ? '' : (string) $value);
    }
    $xml->endElement();
}
$xml->endElement();
$xml->endDocument();
header_remove('Content-Type');
header('Content-Type: application/xml; charset=utf-8');
header('Content-Disposition: attachment; filename="' . $queries[$type]['filename'] . '"');
header('X-Content-Type-Options: nosniff');
echo $xml->outputMemory();
exit;
