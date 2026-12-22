<?php
declare(strict_types=1);

require __DIR__ . '/includes/seo.php';

header('Content-Type: text/plain; charset=UTF-8');
echo "User-agent: *\nAllow: /\nDisallow: /includes/\n\nSitemap: " . siteBaseUrl() . "/sitemap.xml\n";
