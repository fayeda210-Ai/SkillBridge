<?php
declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

require_http_method('GET');

json_success('CSRF token generated', [
    'csrf_token' => csrf_token(),
]);
