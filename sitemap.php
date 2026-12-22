<?php
declare(strict_types=1);

require __DIR__ . '/includes/seo.php';
$site = require __DIR__ . '/includes/site-data.php';

header('Content-Type: application/xml; charset=UTF-8');
$base = siteBaseUrl() . '/';
$siteIncludeMtime = @filemtime(__DIR__ . '/includes/site.php') ?: time();

$xml = new XMLWriter();
$xml->openMemory();
$xml->setIndent(true);
$xml->startDocument('1.0', 'UTF-8');
$xml->startElementNS(null, 'urlset', 'http://www.sitemaps.org/schemas/sitemap/0.9');
$xml->writeAttribute('xmlns:image', 'http://www.google.com/schemas/sitemap-image/1.1');

foreach ($site['pages'] as $page) {
    $file = __DIR__ . '/' . ($page['path'] !== '' ? $page['path'] : 'index.php');
    $mtime = max($siteIncludeMtime, @filemtime($file) ?: $siteIncludeMtime);
    $imageUrl = $base . 'assets/images/' . $page['image'];

    $xml->startElement('url');
    $xml->writeElement('loc', $base . $page['path']);
    $xml->writeElement('lastmod', gmdate('Y-m-d', $mtime));
    if (!empty($page['changefreq'])) {
        $xml->writeElement('changefreq', $page['changefreq']);
    }
    if (!empty($page['priority'])) {
        $xml->writeElement('priority', $page['priority']);
    }
    $xml->startElement('image:image');
    $xml->writeElement('image:loc', $imageUrl);
    $xml->writeElement('image:title', $page['title']);
    $xml->writeElement('image:caption', $page['alt']);
    $xml->endElement();
    $xml->endElement();
}

$xml->endElement();
$xml->endDocument();
echo $xml->outputMemory();
