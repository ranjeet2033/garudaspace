<?php
declare(strict_types=1);

if (basename((string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH)) === 'index.php') {
    header('Location: ./', true, 301);
    exit;
}

require __DIR__ . '/includes/site.php';
