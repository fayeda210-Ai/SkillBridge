<?php
declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/includes/bootstrap.php';

require_http_method('POST');
require_auth();
require_csrf_token();

destroy_user_session();

json_success('Logout successful');
