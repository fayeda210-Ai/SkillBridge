<?php
declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

require_http_method('GET');
$user = require_auth();

json_success('Authenticated user', [
    'user' => $user,
    'profile' => user_profile_summary(db(), $user),
    'csrf_token' => csrf_token(),
]);
