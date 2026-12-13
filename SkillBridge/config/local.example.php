<?php
// Copy this file to config/local.php and edit the values you need.
// Real environment variables always win over this file.
return [
    // --- Database (Laragon defaults) ---
    'DB_HOST' => '127.0.0.1',
    'DB_PORT' => '3306',
    'DB_NAME' => 'skillbridge',
    'DB_USER' => 'root',
    'DB_PASS' => '',

    // --- E-mail ---
    // 'demo' : nothing is sent. Every e-mail (verification / password reset) is saved in a local
    //          "demo mailbox" that you open in the browser: /demo-mailbox.html
    //          Verification is still REQUIRED - you just read the link from the demo mailbox.
    // 'mail' : use PHP mail() (needs MAIL_FROM and a working mail transport).
    'MAIL_MODE' => 'demo',
    'MAIL_FROM' => '',

    // --- Front-end links used inside e-mails ---
    // Leave APP_URL empty to auto-detect (http://localhost/SkillBridge).
    'APP_URL' => 'http://localhost/SkillBridge-Frontend',
    'VERIFY_EMAIL_PATH' => '/verify-email.html',
    'RESET_PASSWORD_PATH' => '/reset-password',

    // --- CORS: only needed if the front-end runs on a different origin/port ---
    // Comma separated, e.g. 'http://localhost:5500,http://127.0.0.1:5500'
    'CORS_ALLOWED_ORIGINS' => '',

    // --- Session cookie: set '1' only when the site is served over HTTPS ---
    'SESSION_COOKIE_SECURE' => '0',
];
