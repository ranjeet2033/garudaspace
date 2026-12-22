<?php
declare(strict_types=1);

require __DIR__ . '/includes/seo.php';
$site = require __DIR__ . '/includes/site-data.php';

header('Content-Type: application/xml; charset=UTF-8');
$base = siteBaseUrl() . '/';
$xml = new XMLWriter();
$xml->openMemory();
$xml->startDocument('1.0', 'UTF-8');
$xml->startElementNS(null, 'urlset', 'http://www.sitemaps.org/schemas/sitemap/0.9');
foreach ($site['pages'] as $page) {
    $xml->startElement('url');
    $xml->writeElement('loc', $base . $page['path']);
    $xml->endElement();
}
$xml->endElement();
$xml->endDocument();
echo $xml->outputMemory();
