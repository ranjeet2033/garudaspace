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

    return 'https://mamtaascro.org';
}

function isSitePreview(): bool
{
    $canonical = parse_url(siteBaseUrl());
    $hostHeader = (string) ($_SERVER['HTTP_HOST'] ?? '');
    $requestHost = strtolower((string) preg_replace('/:\d+$/', '', trim($hostHeader)));
    $canonicalHost = strtolower((string) ($canonical['host'] ?? 'mamtaascro.org'));
    $scriptFolder = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '')), '/');

    return $requestHost !== $canonicalHost
        || $scriptFolder !== rtrim((string) ($canonical['path'] ?? ''), '/');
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
    if (!empty($page['keywords'])) {
        $webPage['keywords'] = $page['keywords'];
    }

    $graph = [
        [
            '@type' => ['Organization', 'ResearchOrganization'],
            '@id' => $organizationId,
            'name' => $site['name'],
            'legalName' => $site['fullName'],
            'alternateName' => ['MAMTA SCRO India', $site['fullName']],
            'url' => $home,
            'logo' => ['@type' => 'ImageObject', 'url' => $home . $site['logo'], 'width' => 192, 'height' => 192],
            'image' => $image,
            'email' => $site['email'],
            'telephone' => $site['telephone'],
            'founder' => [
                '@type' => 'Person',
                'name' => 'Paramveer Singh',
                'jobTitle' => 'Founder & Chief Executive Officer',
            ],
            'foundingLocation' => [
                '@type' => 'Place',
                'name' => 'New Delhi, India',
            ],
            'areaServed' => 'IN',
            'knowsAbout' => [
                'Bhagat Singh Single-Stage Reusable Rocket',
                'Tankless Launch Vehicle Architecture',
                'Liquid-Propellant Rocket Propulsion',
                '3D-Printed LPBF Inconel-718 & GRCop-42 Regenerative Nozzles',
                'Orbital Research Satellites & Space Telescopes',
                'LEO MEO GSO Satellite Deployment',
                'Astrophysics, Cosmology & Particle Physics',
            ],
            'sameAs' => [$home],
            'contactPoint' => [
                '@type' => 'ContactPoint',
                'telephone' => $site['telephone'],
                'email' => $site['email'],
                'contactType' => 'general enquiries',
                'areaServed' => 'IN',
                'availableLanguage' => ['English', 'Hindi'],
            ],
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
            'alternateName' => $site['fullName'],
            'description' => $site['pages']['home']['description'],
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
