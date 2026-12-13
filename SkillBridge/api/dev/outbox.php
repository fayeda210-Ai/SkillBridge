<?php
declare(strict_types=1);
// Demo-only endpoint: lists the e-mails the system "sent" while MAIL_MODE=demo.
// It answers 404 in any other mode and (by default) only to requests coming from this computer.
require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';
require_http_method('GET');

if (!is_demo_mail_mode()) {
    json_error('Not found', [], 404);
}
$remote = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
if (!in_array($remote, ['127.0.0.1', '::1'], true) && app_config('DEMO_OUTBOX_ALLOW_REMOTE', '0') !== '1') {
    json_error('The demo mailbox is only available from the computer running the server.', [], 403);
}

$filterEmail = strtolower(trim((string) ($_GET['email'] ?? '')));
$limit = min(100, max(1, (int) ($_GET['limit'] ?? 20)));
$path = demo_outbox_path();
$messages = [];
if (is_file($path)) {
    $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [];
    foreach (array_reverse($lines) as $line) {
        $row = json_decode($line, true);
        if (!is_array($row)) continue;
        if ($filterEmail !== '' && strtolower((string) ($row['to'] ?? '')) !== $filterEmail) continue;
        $messages[] = $row;
        if (count($messages) >= $limit) break;
    }
}
json_success('Demo mailbox', ['mail_mode' => 'demo', 'messages' => $messages]);
