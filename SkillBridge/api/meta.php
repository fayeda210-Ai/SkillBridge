<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/includes/bootstrap.php';
require_http_method('GET');

// Fixed vocabularies + the locations that currently appear on publicly visible jobs (for the search filter).
$stmt = db()->query(
    "SELECT DISTINCT j.location
     FROM jobs j
     JOIN company_profiles cp ON cp.user_id = j.company_id AND cp.approval_status = 'Approved'
     JOIN users cu ON cu.id = j.company_id AND cu.status = 'Active'
     WHERE j.status = 'Published' AND (j.deadline IS NULL OR j.deadline >= CURDATE())
       AND j.location IS NOT NULL AND j.location <> ''
     ORDER BY j.location ASC LIMIT 100"
);

json_success('Metadata retrieved', [
    'roles' => SKILLBRIDGE_ROLES,
    'job_types' => SKILLBRIDGE_JOB_TYPES,
    'job_statuses' => SKILLBRIDGE_JOB_STATUSES,
    'application_statuses' => SKILLBRIDGE_APPLICATION_STATUSES,
    'company_approval_statuses' => SKILLBRIDGE_COMPANY_APPROVAL_STATUSES,
    'locations' => array_map('strval', $stmt->fetchAll(PDO::FETCH_COLUMN)),
]);
