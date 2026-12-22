<?php
declare(strict_types=1);

function siteBaseUrl(): string
{
    $configured = getenv('MAMTA_SITE_URL');
    if (is_string($configured) && filter_var($configured, FILTER_VALIDATE_URL)) {
        $parts = parse_url($configured);
        if (($parts['scheme'] ?? '') === 'https' && !isset($parts['user']) && !isset($parts['pass'])
            && !isset($parts['query']) && !isset($parts['fragment'])) {
            return rtrim($configured, '/');
        }
    }

    return 'https://mamtascro.org';
}

function isSitePreview(): bool
{
    $canonical = parse_url(siteBaseUrl());
    $request = parse_url('http://' . ($_SERVER['HTTP_HOST'] ?? ''));
    $scriptFolder = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '')), '/');
    return strcasecmp($request['host'] ?? '', $canonical['host'] ?? '') !== 0
        || ($request['port'] ?? 443) !== ($canonical['port'] ?? 443)
        || $scriptFolder !== rtrim($canonical['path'] ?? '', '/');
}

function siteStructuredData(array $site, array $page, string $url, string $image): array
{
    $home = siteBaseUrl() . '/';
    $organizationId = $home . '#organization';
    $websiteId = $home . '#website';
    $webPage = [
        '@type' => $page['type'] ?? 'WebPage',
        '@id' => $url . '#webpage',
        'url' => $url,
        'name' => $page['title'],
        'description' => $page['description'],
        'inLanguage' => 'en-IN',
        'isPartOf' => ['@id' => $websiteId],
        'about' => ['@id' => $organizationId],
        'primaryImageOfPage' => ['@type' => 'ImageObject', 'url' => $image, 'caption' => $page['alt']],
    ];

    $graph = [
        [
            '@type' => 'Organization',
            '@id' => $organizationId,
            'name' => $site['name'],
            'alternateName' => $site['fullName'],
            'url' => $home,
            'logo' => ['@type' => 'ImageObject', 'url' => $home . $site['logo'], 'width' => 192, 'height' => 192],
            'email' => $site['email'],
            'telephone' => $site['telephone'],
            'address' => [
                '@type' => 'PostalAddress',
                'streetAddress' => $site['streetAddress'],
                'addressLocality' => $site['addressLocality'],
                'addressRegion' => $site['addressRegion'],
                'postalCode' => $site['postalCode'],
                'addressCountry' => $site['addressCountry'],
            ],
        ],
        [
            '@type' => 'WebSite',
            '@id' => $websiteId,
            'url' => $home,
            'name' => $site['name'],
            'inLanguage' => 'en-IN',
            'publisher' => ['@id' => $organizationId],
        ],
    ];

    if ($page['path'] !== '') {
        $breadcrumbId = $url . '#breadcrumb';
        $webPage['breadcrumb'] = ['@id' => $breadcrumbId];
        $graph[] = [
            '@type' => 'BreadcrumbList',
            '@id' => $breadcrumbId,
            'itemListElement' => [
                ['@type' => 'ListItem', 'position' => 1, 'name' => 'Home', 'item' => $home],
                ['@type' => 'ListItem', 'position' => 2, 'name' => $page['name'], 'item' => $url],
            ],
        ];
    }

    $graph[] = $webPage;

    return ['@context' => 'https://schema.org', '@graph' => $graph];
}
