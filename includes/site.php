<?php
declare(strict_types=1);

$page = $page ?? 'home';
$site = require __DIR__ . '/site-data.php';
require __DIR__ . '/seo.php';
$pages = $site['pages'];
$pageDetails = $pages[$page];
$email = $site['email'];
$phone = $site['phone'];
$telephone = $site['telephone'];
$address = $site['streetAddress'] . ', ' . $site['addressLocality'] . ' ' . $site['postalCode'];
$topics = ['General enquiry', 'Research collaboration', 'Careers', 'Syllabus enquiry', 'Media enquiry'];
$values = ['name' => '', 'email' => '', 'topic' => $topics[0], 'message' => ''];
$errors = [];
$draft = null;

if ($page === 'contact' && ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
    $limits = ['name' => 100, 'email' => 254, 'topic' => 40, 'message' => 1500];
    foreach ($limits as $field => $length) {
        $submitted = $_POST[$field] ?? '';
        $values[$field] = is_string($submitted) ? trim(mb_scrub($submitted, 'UTF-8')) : '';
        if (mb_strlen($values[$field], 'UTF-8') > $length) {
            $errors[$field] = 'Use ' . $length . ' characters or fewer.';
            $values[$field] = mb_substr($values[$field], 0, $length, 'UTF-8');
        }
    }
    if ($values['name'] === '') $errors['name'] = 'Enter your name.';
    if (!filter_var($values['email'], FILTER_VALIDATE_EMAIL)) $errors['email'] = 'Enter a valid email address.';
    if (!in_array($values['topic'], $topics, true)) $errors['topic'] = 'Choose an enquiry type.';
    if ($values['message'] === '') $errors['message'] = 'Enter a message.';
    if (!$errors) {
        $body = "Hello MAMTA SCRO,\r\n\r\n" . $values['message'] . "\r\n\r\n"
            . $values['name'] . "\r\n" . $values['email'];
        $draft = 'mailto:' . $email . '?subject=' . rawurlencode($values['topic']) . '&body=' . rawurlencode($body);
    } else {
        http_response_code(422);
    }
}

function e(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function brand(): void
{
    ?>
    <a href="./" class="brand" aria-label="MAMTA SCRO home">
        <span class="brand-mark"><img src="assets/images/logo.webp" alt="" width="42" height="25"></span>
        <span class="brand-name">MAMTA <b>SCRO</b><small>SPACE RESEARCH</small></span>
    </a>
    <?php
}

function button(string $href, string $label, string $style = 'primary'): void
{
    ?>
    <a class="button button--<?= e($style) ?>" href="<?= e($href) ?>"><?= e($label) ?><span aria-hidden="true">↗</span></a>
    <?php
}

function intro(string $pageName, string $headline, string $copy): void
{
    ?>
    <header class="inner-intro">
        <div class="shell">
            <nav class="eyebrow breadcrumb" aria-label="Breadcrumb">
                <a href="./">Home</a><span aria-hidden="true">›</span><span aria-current="page"><?= e($pageName) ?></span>
            </nav>
            <h1><?= e($headline) ?><span class="accent">.</span></h1>
            <p class="lede"><?= e($copy) ?></p>
        </div>
    </header>
    <?php
}

function features(array $items): void
{
    ?>
    <div class="feature-grid">
    <?php foreach ($items as [$label, $heading, $copy]): ?>
        <article class="feature">
            <p class="eyebrow"><?= e($label) ?></p>
            <h3><?= e($heading) ?></h3>
            <p><?= e($copy) ?></p>
        </article>
    <?php endforeach; ?>
    </div>
    <?php
}

function collaboration(string $heading = 'Contact MAMTA SCRO', string $label = 'Contact the team', string $href = 'contact.php'): void
{
    ?>
    <section class="closing">
        <div class="shell closing-inner">
            <h2><?= e($heading) ?></h2>
            <?php button($href, $label); ?>
        </div>
    </section>
    <?php
}

function modelViewer(string $model, string $name, string $poster): void
{
    $cycle = $model === 'engine';
    $rocketAnatomy = $model === 'rocket';
    $nozzleModel = $model === 'nozzle';
    $helpId = 'viewer-help-' . $model;
    $focusTargets = [
        'rocket' => [
            ['all', 'Full vehicle'],
            ['fairing', '01 Fairing'],
            ['airframe', '02 Airframe'],
            ['aft', '03 Propulsion'],
        ],
        'engine' => [
            ['all', 'Full engine'],
            ['turbopumps', 'Turbopumps'],
            ['injector', 'Injector'],
            ['chamber', 'Chamber'],
            ['nozzle', 'Nozzle'],
        ],
        'nozzle' => [
            ['all', 'Full nozzle'],
            ['channels', 'Cooling channels'],
            ['lattice', 'Lattice jacket'],
            ['manifold', 'Exit manifold'],
            ['throat', 'Throat'],
        ],
        'satellite' => [
            ['all', 'Full craft'],
            ['optics', 'Optics & SAR'],
            ['bus', 'Bus & wheels'],
            ['comms', 'Dish & laser'],
            ['thruster', 'Ion thruster'],
            ['arrays', 'Solar arrays'],
        ],
    ];
    ?>
    <figure class="model-viewer<?= $cycle ? ' model-viewer--engine' : '' ?><?= $rocketAnatomy ? ' model-viewer--rocket' : '' ?><?= $nozzleModel ? ' model-viewer--nozzle' : '' ?>" data-viewer="<?= e($model) ?>" data-model-name="<?= e($name) ?>">
        <div class="model-viewport">
            <div class="model-stage" data-stage role="group" aria-label="<?= e($name) ?> 3D model" aria-describedby="<?= e($helpId) ?>">
                <img class="model-poster" src="assets/images/<?= e($poster) ?>" alt="<?= e($name) ?> concept render" width="1280" height="853" decoding="async">
            </div>
            <div class="viewer-heading"><span class="signal-dot"></span> <?= e($name) ?> <span class="viewer-divider"></span> Concept model</div>
            <?php if ($cycle): ?>
                <div class="engine-modes" data-engine-modes hidden role="group" aria-label="3D engine view">
                    <button type="button" data-engine-cutaway aria-pressed="true">Cutaway view</button>
                    <button type="button" data-engine-exterior aria-pressed="false">Exterior view</button>
                </div>
            <?php endif; ?>
            <?php if ($rocketAnatomy): ?>
                <div class="engine-modes" data-rocket-modes hidden role="group" aria-label="3D rocket view">
                    <button type="button" data-rocket-cutaway aria-pressed="true">Section cutaway</button>
                    <button type="button" data-rocket-exterior aria-pressed="false">Exterior view</button>
                </div>
            <?php endif; ?>
            <?php if ($model === 'satellite'): ?>
                <div class="engine-modes" data-sat-modes hidden role="group" aria-label="3D satellite view">
                    <button type="button" data-sat-exterior aria-pressed="true">Exterior view</button>
                    <button type="button" data-sat-cutaway aria-pressed="false">Internal cutaway</button>
                </div>
            <?php endif; ?>
            <?php if ($nozzleModel): ?>
                <div class="engine-modes" data-nozzle-modes hidden role="group" aria-label="3D printed nozzle view">
                    <button type="button" data-nozzle-cutaway aria-pressed="true">Cutaway view</button>
                    <button type="button" data-nozzle-exterior aria-pressed="false">Exterior view</button>
                </div>
            <?php endif; ?>
            <?php if (isset($focusTargets[$model])): ?>
                <div class="viewer-focus-bar" data-focus-controls hidden role="group" aria-label="<?= e($name) ?> subsystem focus">
                    <?php foreach ($focusTargets[$model] as $index => [$targetKey, $targetLabel]): ?>
                        <button type="button" data-focus-target="<?= e($targetKey) ?>" aria-pressed="<?= $index === 0 ? 'true' : 'false' ?>"><?= e($targetLabel) ?></button>
                    <?php endforeach; ?>
                </div>
            <?php endif; ?>
        </div>
        <?php if ($rocketAnatomy): ?>
            <div class="rocket-sections" aria-label="Rocket sections breakdown">
                <div class="engine-cycle-title"><p class="eyebrow"><span class="signal-dot"></span>FULLY REUSABLE · NO FUEL TANK</p><h2>3 Rocket sections</h2></div>
                <div class="rocket-section-actions">
                    <button type="button" class="rocket-explode-btn" data-rocket-explode hidden aria-pressed="false">Explode sections</button>
                </div>
                <div class="rocket-section-copy">
                    <div data-rocket-note="all">
                        <p><strong>Fully reusable tankless stack.</strong> Built in three modular, recoverable sections without any internal fuel tanks: Payload Fairing, Avionics &amp; Composite Airframe, and the Aft Propulsion Bay.</p>
                        <p class="section-tip">Select any section button on the 3D stage to zoom inside, or click <em>Explode sections</em> to separate all three modules.</p>
                    </div>
                    <div data-rocket-note="fairing" hidden>
                        <p><strong>01 Payload Fairing &amp; Dual Payloads.</strong> An aerodynamic ceramic shell carrying both a research satellite and space telescope assembly simultaneously for deployment into LEO, MEO or GSO orbits.</p>
                    </div>
                    <div data-rocket-note="airframe" hidden>
                        <p><strong>02 Avionics &amp; Tankless Airframe.</strong> Houses the flight computer, navigation deck, titanium waffle grid fins, and a lightweight carbon-composite ribbed airframe with zero internal fuel tanks.</p>
                    </div>
                    <div data-rocket-note="aft" hidden>
                        <p><strong>03 Propulsion Bay &amp; Landing Legs.</strong> Structural thrust dome housing the reusable propulsion core, copper nozzle bell, and 4 aerodynamic landing legs for vertical recovery.</p>
                    </div>
                </div>
            </div>
        <?php endif; ?>
        <?php if ($cycle): ?>
            <div class="engine-cycle" aria-label="How rocket engines produce thrust">
                <div class="engine-cycle-title"><p class="eyebrow"><span class="signal-dot"></span>3D ENGINE</p><h2>Engine cycle</h2></div>
                <div class="engine-cycle-controls" data-engine-controls hidden>
                    <div class="chapter-buttons" role="group" aria-label="Engine operation stages">
                        <button type="button" data-engine-phase="0" aria-pressed="true"><small>01</small> Intake</button>
                        <button type="button" data-engine-phase="1" aria-pressed="false"><small>02</small> Combustion</button>
                        <button type="button" data-engine-phase="2" aria-pressed="false"><small>03</small> Exhaust</button>
                    </div>
                    <div class="engine-options" role="group" aria-label="Engine visual controls">
                        <button type="button" data-engine-play>Pause</button>
                    </div>
                </div>
                <div class="engine-phase-copy">
                    <p data-engine-copy="0"><strong>Intake.</strong> Oxidizer and fuel pump into the injector.</p>
                    <p data-engine-copy="1" hidden><strong>Combustion.</strong> Propellants ignite in the chamber.</p>
                    <p data-engine-copy="2" hidden><strong>Exhaust.</strong> Hot gas accelerates through the nozzle.</p>
                </div>
            </div>
        <?php endif; ?>
        <?php if ($nozzleModel): ?>
            <div class="nozzle-specs" aria-label="3D printed LPBF nozzle engineering">
                <p class="eyebrow"><span class="signal-dot"></span> Additive manufacturing</p>
                <h3>3D-Printed LPBF Nozzle</h3>
                <button type="button" class="rocket-explode-btn" data-nozzle-print aria-pressed="false">Laser print sim</button>
                <div class="rocket-section-copy">
                    <p data-nozzle-note="all"><strong>Inconel-718 + GRCop-42 Bi-Metallic Bell.</strong> Laser Powder Bed Fusion (LPBF) prints the copper cooling liner and high-strength superalloy lattice jacket as one seamless regenerative nozzle.</p>
                    <p data-nozzle-note="channels" hidden><strong>48 Conformal Cooling Channels.</strong> Milled internally within the GRCop-42 copper wall between throat and exit manifold, routing cryogenic fuel upward to absorb peak combustion heat.</p>
                    <p data-nozzle-note="lattice" hidden><strong>Helical Iso-Grid Lattice Jacket.</strong> Counter-rotating 3D-printed ribs stiffen the thin bell wall against hoop stress and acoustic vibration while cutting dead mass.</p>
                    <p data-nozzle-note="manifold" hidden><strong>Integral Toroidal Exit Plenum.</strong> Single-piece printed collector manifold distributes incoming cryogenic propellant evenly into all 48 wall channels via printed risers and gussets.</p>
                    <p data-nozzle-note="throat" hidden><strong>Reinforced Throat Collar &amp; Sensors.</strong> Thickened copper thermal barrier and twin thermocouple bosses monitor peak heat flux across the Mach 1 sonic plane.</p>
                    <p class="section-tip">Select any subsystem on the viewport to inspect its printed structure, or run Laser print sim to watch layer-by-layer LPBF sintering.</p>
                </div>
            </div>
        <?php endif; ?>
        <div class="view-controls" data-controls hidden aria-label="3D model controls">
            <button type="button" data-action="rotate" aria-pressed="false">Auto-rotate</button>
            <button type="button" data-action="wireframe" aria-pressed="false">Wireframe</button>
            <?php if ($model === 'satellite'): ?>
                <button type="button" data-action="arrays" aria-pressed="true">Fold arrays</button>
            <?php endif; ?>
            <button type="button" data-action="zoom-in" aria-label="Zoom in">+</button>
            <button type="button" data-action="zoom-out" aria-label="Zoom out">−</button>
            <button type="button" data-action="reset">Reset</button>
        </div>
        <figcaption id="<?= e($helpId) ?>" data-help>Concept render. Enable WebGL to rotate the 3D model.</figcaption>
    </figure>
    <?php
}

$gallery = [
    ['gallery-vehicle.webp', 'Reusable launch vehicle', 'Vehicle', '3D render of an ivory and graphite research rocket.', 'vehicle.php'],
    ['gallery-engine.webp', 'Rocket engine exterior', 'Propulsion', '3D studio render of a metallic rocket engine concept.', 'propulsion.php'],
    ['gallery-cutaway.webp', 'Engine cutaway', 'Propulsion', '3D concept render of a rocket engine with colored streams and glowing exhaust.', 'propulsion.php#engine-cycle'],
    ['gallery-satellite.webp', 'Orbital research satellite', 'Research', '3D render of a research satellite with solar arrays and a reflective dish.', 'research.php'],
];
$canonical = siteBaseUrl() . '/' . $pageDetails['path'];
$imagePath = 'assets/images/' . $pageDetails['image'];
$shareImage = siteBaseUrl() . '/' . $imagePath;
[$shareWidth, $shareHeight, $shareType] = getimagesize(dirname(__DIR__) . '/' . $imagePath);
$structuredData = siteStructuredData($site, $pageDetails, $canonical, $shareImage);
$preview = isSitePreview();
$showLegacyLinks = $preview || siteBaseUrl() !== 'https://mamtascro.org';
?>
<!DOCTYPE html>
<html lang="en-IN">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#080d0a">
    <title><?= e($pageDetails['title']) ?></title>
    <meta name="description" content="<?= e($pageDetails['description']) ?>">
    <meta name="robots" content="<?= $preview ? 'noindex, follow' : 'max-image-preview:large' ?>">
    <link rel="canonical" href="<?= e($canonical) ?>">
    <link rel="icon" type="image/png" sizes="192x192" href="<?= e($site['logo']) ?>">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="<?= e($site['name']) ?>">
    <meta property="og:locale" content="en_IN">
    <meta property="og:title" content="<?= e($pageDetails['title']) ?>">
    <meta property="og:description" content="<?= e($pageDetails['description']) ?>">
    <meta property="og:url" content="<?= e($canonical) ?>">
    <meta property="og:image" content="<?= e($shareImage) ?>">
    <meta property="og:image:type" content="<?= e(image_type_to_mime_type($shareType)) ?>">
    <meta property="og:image:width" content="<?= $shareWidth ?>">
    <meta property="og:image:height" content="<?= $shareHeight ?>">
    <meta property="og:image:alt" content="<?= e($pageDetails['alt']) ?>">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:image:alt" content="<?= e($pageDetails['alt']) ?>">
    <script type="application/ld+json"><?= json_encode($structuredData, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?></script>
    <link rel="preload" href="assets/fonts/display.woff2" as="font" type="font/woff2" crossorigin>
    <?php if ($page === 'home'): ?><link rel="preload" href="assets/images/launch.webp" as="image"><?php endif; ?>
    <link rel="stylesheet" href="assets/site.css">
    <script src="assets/site.js" defer></script>
    <noscript><style>@media(max-width:1100px){.menu-toggle{display:none}.site-header,.home-page .site-header,.primary-nav{position:relative}.header-inner{display:grid;gap:4px;padding-top:12px}.primary-nav{display:flex;flex-flow:row wrap;gap:8px 14px;padding:0 0 8px;max-height:none;border:0;background:transparent}.primary-nav a{min-height:32px}.primary-nav .nav-contact{margin-top:0}}</style></noscript>
    <?php if (in_array($page, ['home', 'vehicle', 'propulsion', 'research'], true)): ?>
        <script type="module" src="assets/viewer.js"></script>
    <?php endif; ?>
</head>
<body class="<?= $page === 'home' ? 'home-page' : 'inner-page' ?><?= $page === 'propulsion' ? ' propulsion-page' : '' ?>">
<div class="scroll-progress" aria-hidden="true"><span></span></div>
<a class="skip-link" href="#main">Skip to content</a>
<header class="site-header" id="top">
    <div class="shell header-inner">
        <?php brand(); ?>
        <button type="button" class="menu-toggle" aria-expanded="false" aria-controls="primary-nav">
            Menu <span aria-hidden="true"></span>
        </button>
        <nav id="primary-nav" class="primary-nav" aria-label="Primary">
            <?php foreach ($pages as $key => $entry): ?>
                <a href="<?= e($entry['path'] ?: './') ?>"<?= $page === $key ? ' aria-current="page"' : '' ?><?= $key === 'contact' ? ' class="nav-contact"' : '' ?>>
                    <?= e($entry['name']) ?><?= $key === 'contact' ? ' <span aria-hidden="true">↗</span>' : '' ?>
                </a>
            <?php endforeach; ?>
        </nav>
    </div>
</header>

<main id="main">
<?php switch ($page):
case 'home': ?>
    <section class="home-hero" aria-labelledby="home-title">
        <div class="shell hero-inner">
            <div class="hero-copy">
                <p class="eyebrow hero-kicker"><span class="signal-dot"></span>MAMTA SCRO <span class="kicker-rule"></span> MISSION UNIVERSE</p>
                <h1 id="home-title">Space research<br>from <span>India.</span></h1>
                <p class="hero-description">Mission Universe is the initiative of <strong>MAMTA SCRO</strong> (<?= e($site['fullName']) ?>) in New Delhi—featuring <strong>Bhagat Singh</strong>, a <strong>single-stage, fully reusable rocket without a fuel tank</strong>.</p>
                <div class="actions">
                    <a class="button button--primary" href="#flight-sequence">Start flight sequence <span aria-hidden="true">↓</span></a>
                    <a class="button button--outline" href="propulsion.php"><span class="button-model-icon" aria-hidden="true">◇</span> View engine in 3D</a>
                </div>
            </div>
            <figure class="hero-viewer" data-viewer="rocket" data-model-name="Bhagat Singh — Reusable rocket" aria-label="Bhagat Singh interactive reusable rocket">
                <div class="hero-model-stage" data-stage>
                    <div class="hero-frame" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
                </div>
                <figcaption class="hero-model-bar" data-controls hidden>
                    <div class="hero-model-label">
                        <span class="eyebrow"><span class="signal-dot"></span>Bhagat Singh · Single-Stage Reusable</span>
                        <span id="viewer-help" data-help>Without fuel tank · Drag to rotate.</span>
                    </div>
                    <div class="hero-model-buttons" role="group" aria-label="Rocket rotation controls">
                        <button type="button" data-action="orbit-left" aria-label="Rotate rocket left">←</button>
                        <button type="button" data-action="orbit-right" aria-label="Rotate rocket right">→</button>
                        <button type="button" data-action="reset" aria-label="Reset rocket view">↺</button>
                    </div>
                </figcaption>
            </figure>
            <p class="hero-caption"><span></span> Launch concept illustration</p>
            <a class="scroll-cue" href="#flight-sequence"><span aria-hidden="true">↓</span> 3D flight sequence</a>
        </div>
    </section>
    <div class="index-band">
        <div class="shell index-grid">
            <?php foreach ([
                ['vehicle.php', '01', 'Launch Vehicle', 'Bhagat Singh · Single-stage, no fuel tank'],
                ['propulsion.php', '02', 'Propulsion', 'Interactive engine viewer'],
                ['research.php', '03', 'Research', 'Orbital and space science'],
            ] as [$href, $number, $label, $caption]): ?>
                <a href="<?= e($href) ?>" class="index-link">
                    <span class="index-number" aria-hidden="true"><?= e($number) ?></span>
                    <span><strong><?= e($label) ?></strong><small><?= e($caption) ?></small></span>
                    <span class="index-arrow" aria-hidden="true">↗</span>
                </a>
            <?php endforeach; ?>
        </div>
    </div>

    <section class="flight-track" id="flight-sequence" data-flight aria-labelledby="flight-heading">
        <div class="flight-pin" data-viewer="rocket" data-model-name="Mission Universe flight">
            <div class="flight-space" aria-hidden="true"></div>
            <div class="shell flight-layout">
                <div class="flight-copy">
                    <p class="eyebrow"><span class="signal-dot"></span>3D FLIGHT CONCEPT</p>
                    <h2 id="flight-heading">From launch<br> to <span class="accent">orbit.</span></h2>
                    <div class="flight-phases">
                        <article data-flight-copy="0"><h3>Liftoff</h3><p>The model rises as the engine sends exhaust downward.</p></article>
                        <article data-flight-copy="1"><h3>Atmospheric climb</h3><p>The vehicle pitches toward the horizon as it gains speed.</p></article>
                        <article data-flight-copy="2"><h3>Approaching orbit</h3><p>Engine cutoff — the vehicle coasts in low orbit.</p></article>
                    </div>
                </div>
                <div class="flight-stage" data-stage>
                    <img src="assets/images/gallery-vehicle.webp" alt="3D illustration of the Mission Universe launch concept" width="1280" height="853" loading="lazy">
                    <div class="hero-frame" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
                </div>
                <div class="flight-controls" data-controls hidden>
                    <div class="chapter-buttons" role="group" aria-label="Choose a flight chapter">
                        <button type="button" data-flight-step="0" aria-pressed="true"><small>01</small> Liftoff</button>
                        <button type="button" data-flight-step="1" aria-pressed="false"><small>02</small> Climb</button>
                        <button type="button" data-flight-step="2" aria-pressed="false"><small>03</small> Orbit</button>
                    </div>
                    <div class="flight-status"><span data-help>Scroll to fly or select a chapter.</span><a href="#orbital-tracking">Track launch in space ↓</a></div>
                </div>
            </div>
        </div>
    </section>

    <section class="section shell" id="orbital-tracking" aria-labelledby="tracking-heading">
        <div class="section-head">
            <div><p class="eyebrow"><span class="signal-dot"></span>GROUND TO SOLAR SYSTEM</p><h2 id="tracking-heading">Yamuna Vihar to <span class="accent">Solar System.</span></h2></div>
        </div>
        <figure class="model-viewer model-viewer--tracking" data-viewer="tracking" data-model-name="Ground-to-Solar-System tracking">
            <div class="model-viewport">
                <div class="model-stage" data-stage role="group" aria-label="Yamuna Vihar to Solar System 3D Launch Animation" aria-describedby="viewer-help-tracking">
                    <img class="model-poster" src="assets/images/orbit.webp" alt="Earth to space orbital tracking illustration" width="1672" height="941" loading="lazy" decoding="async">
                </div>
                <div class="engine-modes" data-tracking-modes hidden role="group" aria-label="Tracking camera mode">
                    <button type="button" data-tracking-auto aria-pressed="true">Auto journey</button>
                    <button type="button" data-tracking-global aria-pressed="false">Earth &amp; satellites</button>
                    <button type="button" data-tracking-solar aria-pressed="false">Solar system</button>
                </div>
                <div class="viewer-focus-bar" data-tracking-stages role="group" aria-label="Launch trajectory milestones">
                    <button type="button" data-tracking-stage="0" aria-pressed="true">01 Yamuna Vihar</button>
                    <button type="button" data-tracking-stage="1" aria-pressed="false">02 Earth climb</button>
                    <button type="button" data-tracking-stage="2" aria-pressed="false">03 Satellite net</button>
                    <button type="button" data-tracking-stage="3" aria-pressed="false">04 Solar system</button>
                </div>
            </div>
            <div class="view-controls view-controls--tracking" data-controls hidden aria-label="3D model controls">
                <button type="button" data-tracking-play>Pause</button>
                <button type="button" data-action="rotate" aria-pressed="false">Auto-rotate</button>
                <button type="button" data-action="zoom-in" aria-label="Zoom in">+</button>
                <button type="button" data-action="zoom-out" aria-label="Zoom out">−</button>
                <button type="button" data-action="reset">Reset</button>
            </div>
            <figcaption id="viewer-help-tracking" data-help>Yamuna Vihar, Delhi (28.70°N, 77.27°E) · Drag to rotate · + / − to zoom.</figcaption>
        </figure>
    </section>

    <section class="engine-preview" id="engine-preview" aria-labelledby="engine-preview-heading">
        <div class="shell">
            <div class="section-head">
                <div><p class="eyebrow"><span class="signal-dot"></span>3D PROPULSION</p><h2 id="engine-preview-heading">Rocket engine <span class="accent">cutaway.</span></h2></div>
                <div><?php button('propulsion.php#engine-cycle', 'Full engine page', 'outline'); ?></div>
            </div>
            <?php modelViewer('engine', 'Rocket engine', 'gallery-cutaway.webp'); ?>
        </div>
    </section>

    <section class="section shell" id="programs">
        <div class="section-head">
            <div><p class="eyebrow"><span class="signal-dot"></span>3D GALLERY</p><h2>Mission Universe <span class="accent">in 3D.</span></h2></div>
            <div><?php button('gallery.php', 'View the full gallery', 'outline'); ?></div>
        </div>
        <div class="image-grid image-grid--renders">
        <?php foreach ($gallery as [$file, $heading, $label, $alt, $href]): ?>
            <a class="image-card" href="<?= e($href) ?>">
                <img src="assets/images/<?= e($file) ?>" alt="<?= e($alt) ?>" loading="lazy" decoding="async" width="1280" height="853">
                <div class="image-card-caption"><div><p class="eyebrow"><?= e($label) ?></p><h3><?= e($heading) ?></h3></div><span aria-hidden="true">↗</span></div>
            </a>
        <?php endforeach; ?>
        </div>
    </section>
    <section class="orbit-banner">
        <div class="shell">
            <p class="eyebrow"><span class="signal-dot"></span>SINGLE-STAGE · FULLY REUSABLE · NO FUEL TANK</p>
            <h2>Mission Universe<br>research goals.</h2>
            <p>A single-stage, fully reusable rocket without an internal fuel tank—designed to launch satellites and space telescopes simultaneously to LEO, MEO and GSO orbits. We are committed to pushing the boundaries of space research and technology for a sustainable future.</p>
            <?php button('mission.php', 'Our mission', 'outline'); ?>
        </div>
    </section>
    <section class="shell section" id="founder" aria-labelledby="home-founder-heading">
        <div class="section-head">
            <div><p class="eyebrow"><span class="signal-dot"></span>LEADERSHIP</p><h2 id="home-founder-heading">Founder &amp; <span class="accent">vision.</span></h2></div>
            <div><?php button('team.php', 'Meet the full team', 'outline'); ?></div>
        </div>
        <article class="leader">
            <img src="assets/images/founder.webp" alt="Paramveer Singh, founder and CEO of MAMTA SCRO" width="760" height="842" loading="lazy" decoding="async">
            <div>
                <p class="eyebrow"><span class="signal-dot"></span>FOUNDER &amp; CEO</p>
                <h3>Paramveer Singh</h3>
                <p class="lede">Founder and Chief Executive Officer of MAMTA SCRO (<?= e($site['fullName']) ?>), leading the Mission Universe initiative for single-stage reusable launch and space research from New Delhi, India.</p>
                <div class="actions">
                    <?php button('team.php', 'Explore our team'); ?>
                    <?php button('contact.php', 'Contact the organization', 'outline'); ?>
                </div>
            </div>
        </article>
    </section>
    <section class="shell section" aria-labelledby="organization-resources">
        <div class="section-head"><div><p class="eyebrow"><span class="signal-dot"></span>MAMTA SCRO — <?= e(strtoupper($site['fullName'])) ?></p><h2 id="organization-resources">Organization &amp; resources.</h2></div></div>
        <div class="resource-grid">
            <a class="resource-link" href="about.php"><h3>About MAMTA SCRO</h3><span>Our purpose and research priorities</span><b aria-hidden="true">↗</b></a>
            <a class="resource-link" href="careers.php#recruitment-archive"><h3>Vacancy archive</h3><span>2023 recruitment notice and eligibility</span><b aria-hidden="true">↗</b></a>
            <a class="resource-link" href="syllabus.php"><h3>Exam syllabus</h3><span>Main and preliminary examination PDFs</span><b aria-hidden="true">↗</b></a>
        </div>
    </section>
    <?php collaboration(); break;

case 'about':
    intro($pageDetails['name'], 'About MAMTA SCRO', $site['fullName'] . ' is based in New Delhi, India. Its Mission Universe initiative covers aerospace concepts and space science.');
    ?>
    <section class="shell section split">
        <figure class="editorial-image"><img src="assets/images/gallery-satellite.webp" alt="Concept render of a research satellite with an antenna and solar arrays" width="1280" height="853" loading="lazy" decoding="async"><figcaption>Mission Universe · Research satellite concept</figcaption></figure>
        <div>
            <h2>Mission Universe.</h2>
            <p class="lede">The initiative describes a single-stage, fully reusable rocket designed by the organization to launch satellites and space telescopes simultaneously into LEO, MEO and GSO orbits. We are committed to pushing the boundaries of space research and technology for a sustainable future.</p>
            <div class="actions">
                <?php button('mission.php', 'Read our mission'); ?>
                <?php button('team.php', 'Meet our team', 'outline'); ?>
            </div>
        </div>
    </section>
    <section class="shell section section--compact" aria-labelledby="about-focus">
        <div class="archive-heading"><h2 id="about-focus">Research areas.</h2></div>
        <?php features([
            ['AEROSPACE', 'Reusable launch', 'MAMTA SCRO’s concept features a single-stage, tankless, fully reusable vehicle designed to deploy satellites and telescope payloads simultaneously to LEO, MEO and GSO classes.'],
            ['INSTRUMENTS', 'Satellites & landers', 'The organization is interested in instruments for orbital observation and in lander concepts for studying planetary environments and gravity.'],
            ['SCIENCE', 'Cosmology & particle physics', 'The stated research interests include dark matter, dark energy and particles such as photons, gluons and hadrons.'],
        ]); ?>
        <article class="information-panel hindi-summary" lang="hi">
            <h2>संस्था का परिचय</h2>
            <p>ममता एससीआरओ नई दिल्ली स्थित एक अंतरिक्ष अनुसंधान संस्था है। मिशन यूनिवर्स के तहत संस्था पुनः प्रयोज्य प्रक्षेपण यान, उपग्रहों, दूरबीनों और वैज्ञानिक उपकरणों की अवधारणाओं पर ध्यान देती है। ब्रह्मांड विज्ञान और कण भौतिकी भी इसके शोध के विषय हैं।</p>
        </article>
        <?php if ($showLegacyLinks): ?><a class="source-link" href="https://mamtascro.org/about.php">Original MAMTA SCRO About page <span aria-hidden="true">↗</span></a><?php endif; ?>
    </section>
    <?php collaboration(); break;

case 'mission':
    intro($pageDetails['name'], 'Mission Universe research goals', 'MAMTA SCRO’s mission connects reusable launch concepts with scientific instruments, orbital observation and fundamental physics.');
    ?>
    <section class="shell section split">
        <figure class="editorial-image"><img src="assets/images/orbit.webp" alt="Concept illustration of a satellite above Earth" width="1672" height="941" loading="lazy" decoding="async"><figcaption>Concept illustration · Earth observation</figcaption></figure>
        <div><h2>Space science for public benefit.</h2>
            <p class="lede">Mission Universe aims to support research and engineering in India—featuring a single-stage, fully reusable rocket designed to launch satellites and space telescopes simultaneously to LEO, MEO and GSO orbits. We are committed to pushing the boundaries of space research and technology for a sustainable future.</p>
            <?php button('research.php', 'Explore our research', 'outline'); ?>
        </div>
    </section>
    <section class="shell section section--compact" aria-labelledby="mission-priorities">
        <div class="archive-heading"><h2 id="mission-priorities">Mission priorities.</h2></div>
        <?php features([
            ['LAUNCH', 'Reusable spaceflight', 'A single-stage, fully reusable rocket designed to launch satellites and telescope payloads simultaneously in one mission, deploying across Low Earth (LEO), Medium Earth (MEO) and Geosynchronous (GSO) orbits.'],
            ['COSMOS', 'Cosmology research', 'Study questions about dark matter, dark energy and the structure of the universe through observation and research.'],
            ['PUBLIC BENEFIT', 'Space science for society', 'Explore public-interest uses of space data, including Earth observation, and how research findings can be shared.'],
            ['INSTRUMENTS', 'Satellite & lander concepts', 'Explore instruments for satellites and landers that could study gravity and other features of planetary environments.'],
            ['FUNDAMENTALS', 'Particle physics', 'Explore electrons, protons, neutrons, photons and gluons, and how those particles relate to matter and radiation.'],
            ['ENGINEERING', 'Space technology in India', 'Support research into materials, propulsion and spacecraft concepts in India.'],
        ]); ?>
        <?php if ($showLegacyLinks): ?><a class="source-link" href="https://mamtascro.org/our-mission.php">Original MAMTA SCRO mission page <span aria-hidden="true">↗</span></a><?php endif; ?>
    </section>
    <?php collaboration('Mission Universe team', 'Meet the team', 'team.php'); break;

case 'vehicle':
case 'propulsion':
    $engine = $page === 'propulsion';
    $name = $engine ? 'Rocket engine' : 'Bhagat Singh · Reusable rocket';
    $poster = $engine ? 'gallery-cutaway.webp' : 'gallery-vehicle.webp';
    $other = $engine ? 'vehicle.php' : 'propulsion.php';
    $otherLabel = $engine ? 'Explore the launch vehicle' : 'Explore propulsion';
    intro(
        $pageDetails['name'],
        $engine ? 'Rocket engine cutaway in 3D' : 'Reusable launch vehicle concept',
        $engine ? 'Follow propellant intake, combustion and exhaust in an interactive model of a liquid-propellant rocket engine. Switch views to inspect the exterior.' : 'A single-stage, fully reusable rocket designed by MAMTA SCRO to launch satellites and space telescopes simultaneously in one mission across LEO, MEO and GSO orbits.'
    );
    ?>
    <section class="shell section section--viewer"<?= $engine ? ' id="engine-cycle"' : '' ?>>
        <?php modelViewer($engine ? 'engine' : 'rocket', $name, $poster); ?>
        <div class="viewer-notes">
            <div><h2><?= $engine ? 'How to read the engine model.' : 'What the vehicle model shows.' ?></h2></div>
            <div><p><?= $engine
                ? 'The cutaway exposes the chamber and nozzle. The exterior shows the bell, casing and mounting ring. The colors distinguish the separate propellant paths from the hot exhaust.'
                : 'Designed as a single-stage, tankless, fully reusable launch vehicle, it carries satellites and space telescopes simultaneously to LEO, MEO and GSO orbit classes while recovering intact. We are committed to pushing the boundaries of space research and technology for a sustainable future.' ?></p>
            <p class="model-disclosure"><?= $engine ? 'Educational model of general rocket-engine principles.' : 'Concept model of the Mission Universe vehicle.' ?></p>
            <?php button($other, $otherLabel, 'outline'); ?></div>
        </div>
    </section>
    <?php if ($engine): ?>
        <section class="shell section section--viewer" id="printed-nozzle">
            <div class="section-head">
                <div>
                    <p class="eyebrow"><span class="signal-dot"></span> Additive propulsion hardware</p>
                    <h2>3D-printed regenerative nozzle.</h2>
                </div>
                <p class="muted">Inspect the single-piece LPBF Inconel-718 and GRCop-42 bell, internal helical cooling channels, toroidal exit plenum and live laser-sintering layer simulation.</p>
            </div>
            <?php modelViewer('nozzle', '3D-Printed LPBF Nozzle', 'gallery-cutaway.webp'); ?>
        </section>
    <?php endif; ?>
    <?php if (!$engine): ?>
        <section class="shell section section--compact" aria-labelledby="vehicle-orbits">
            <div class="archive-heading"><h2 id="vehicle-orbits">Orbital destinations in the mission concept.</h2></div>
            <?php features([
                ['LEO', 'Low Earth orbit', 'The nearest of the three orbit classes listed in the MAMTA SCRO mission. Satellites often use it for Earth observation.'],
                ['MEO', 'Medium Earth orbit', 'The region between low Earth orbit and geosynchronous orbit. Navigation satellites commonly operate in this region.'],
                ['GSO', 'Geosynchronous orbit', 'An orbit whose period matches Earth’s rotation. MAMTA SCRO lists it among the destinations considered in its mission concept.'],
            ]); ?>
            <a class="source-link" href="mission.php">See the Mission Universe research goals <span aria-hidden="true">↗</span></a>
            <a class="source-link" href="https://science.nasa.gov/earth/earth-observatory/catalog-of-earth-satellite-orbits/">NASA’s guide to Earth satellite orbits <span aria-hidden="true">↗</span></a>
        </section>
    <?php endif; ?>
    <?php collaboration('Research and engineering enquiries', 'Contact MAMTA SCRO', 'contact.php?topic=Research%20collaboration#enquiry'); break;

case 'research':
    intro($pageDetails['name'], 'Space research and satellite concepts', 'MAMTA SCRO’s published research priorities include orbital observation, satellite and lander instruments, cosmology and particle physics.');
    ?>
    <section class="shell section section--compact" aria-labelledby="research-areas">
        <div class="archive-heading"><h2 id="research-areas">Scientific research interests.</h2></div>
        <?php features([
            ['OBSERVATION', 'Satellites & telescopes', 'Satellites can carry sensors that observe Earth, while space telescopes observe distant objects. MAMTA SCRO includes both types of payload in its published mission.'],
            ['COSMOS', 'Dark matter & dark energy', 'These are separate research questions. Dark matter is studied through its gravitational effects, while dark energy is associated with the accelerating expansion of the universe.'],
            ['FUNDAMENTALS', 'Particle physics', 'The mission lists interests in electrons, protons, neutrons, photons, gluons and hadrons, the group of particles that includes protons and neutrons.'],
        ]); ?>
        <a class="source-link" href="https://science.nasa.gov/dark-matter/">NASA’s dark matter overview <span aria-hidden="true">↗</span></a>
        <a class="source-link" href="https://science.nasa.gov/dark-energy/">NASA’s dark energy overview <span aria-hidden="true">↗</span></a>
        <div class="research-viewer">
            <div class="section-head">
                <div><p class="eyebrow"><span class="signal-dot"></span>MODERN ORBITAL SPACECRAFT</p><h2>Next-gen research satellite.</h2></div>
                <p>Explore the octagonal MLI bus, optical telescope &amp; SAR radar, Ka-band &amp; laser inter-satellite links, spinning reaction wheels, Hall-effect ion thruster and articulated GaAs solar arrays.</p>
            </div>
            <?php modelViewer('satellite', 'Modern research satellite', 'gallery-satellite.webp'); ?>
        </div>
    </section>
    <?php collaboration('Research collaboration', 'Contact the research team', 'contact.php?topic=Research%20collaboration#enquiry'); break;

case 'gallery':
    intro($pageDetails['name'], 'Mission Universe 3D gallery', 'View illustrated concepts for the reusable launch vehicle, rocket engine and research satellite. Open any render to enlarge it or follow its link to the 3D viewer.');
    ?>
    <section class="shell section section--compact" aria-labelledby="gallery-renders">
        <div class="archive-heading"><h2 id="gallery-renders">Launch, propulsion and satellite renders.</h2></div>
        <div class="image-grid image-grid--renders">
        <?php foreach ($gallery as [$file, $heading, $label, $alt, $href]): ?>
            <a class="image-card" data-gallery href="assets/images/<?= e($file) ?>" data-caption="<?= e($heading) ?>" data-model-link="<?= e($href) ?>">
                <img src="assets/images/<?= e($file) ?>" alt="<?= e($alt) ?>" width="1280" height="853" loading="lazy" decoding="async">
                <div class="image-card-caption"><div><p class="eyebrow"><?= e($label) ?></p><h3><?= e($heading) ?></h3></div><span aria-hidden="true">+</span></div>
            </a>
        <?php endforeach; ?>
        </div>
        <dialog class="gallery-dialog" aria-labelledby="gallery-caption">
            <button class="gallery-close" type="button" aria-label="Close image">×</button>
            <figure><img src="assets/images/gallery-vehicle.webp" alt=""><figcaption id="gallery-caption"></figcaption></figure>
            <div class="gallery-nav">
                <button type="button" data-gallery-prev aria-label="Previous image">←</button>
                <span data-gallery-count aria-live="polite"></span>
                <button type="button" data-gallery-next aria-label="Next image">→</button>
                <a class="button button--outline" data-gallery-model href="vehicle.php">Explore in 3D <span aria-hidden="true">↗</span></a>
            </div>
        </dialog>
    </section>
    <?php if ($showLegacyLinks): ?>
    <section class="shell section section--compact" aria-labelledby="gallery-archive-title">
        <div class="information-panel information-panel--split">
            <div><h2 id="gallery-archive-title">Original gallery.</h2><p>Browse MAMTA SCRO’s original collection of 19 illustrations about astronauts, satellites and space exploration.</p></div>
            <?php button('https://mamtascro.org/gallery.php', 'Open original gallery', 'outline'); ?>
        </div>
    </section>
    <?php endif; break;

case 'team':
    intro($pageDetails['name'], 'Leadership and team', 'MAMTA SCRO’s published team roster covers laboratory research, IT, office operations, technical support and finance.');
    ?>
    <section class="shell section section--compact">
        <article class="leader">
            <img src="assets/images/founder.webp" alt="Paramveer Singh, founder and CEO of MAMTA SCRO" width="760" height="842" loading="lazy" decoding="async">
            <div><p class="eyebrow"><span class="signal-dot"></span>FOUNDER & CEO</p><h2>Paramveer Singh</h2>
                <p class="lede">MAMTA SCRO identifies Paramveer Singh as its founder and chief executive officer.</p>
                <?php button('contact.php', 'Contact the organization', 'outline'); ?>
            </div>
        </article>
        <div class="team-roster">
            <h2>Research & operations</h2>
            <ul>
            <?php foreach ([
                ['Babeeta Singh Rajput', 'Office Incharge'],
                ['Mukesh Kumar', 'IT Manager'],
                ['Archana Rajput', 'Lab Incharge'],
                ['K Rajni', 'Research Assistant'],
                ['Pawan Kumar Gupta', 'Computer Data Entry'],
                ['Sheetal Kumari Rajput', 'Technician MTS'],
                ['Vandana Verma', 'Technician MTS'],
                ['Manju Verma', 'MTS'],
                ['Satish Kumar Lodhi', 'Head of Finance'],
            ] as [$person, $role]): ?>
                <li><strong><?= e($person) ?></strong><span><?= e($role) ?></span></li>
            <?php endforeach; ?>
            </ul>
        </div>
        <?php if ($showLegacyLinks): ?><a class="source-link" href="https://mamtascro.org/ourteam.php">Original MAMTA SCRO team roster <span aria-hidden="true">↗</span></a><?php endif; ?>
    </section>
    <?php collaboration('Recruitment information', 'Careers and vacancies', 'careers.php'); break;

case 'careers':
    require __DIR__ . '/recruitment.php';
    break;

case 'syllabus':
    require __DIR__ . '/syllabus-content.php';
    break;

case 'contact':
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'GET' && isset($_GET['topic']) && in_array($_GET['topic'], $topics, true)) {
        $values['topic'] = $_GET['topic'];
    }
    intro($pageDetails['name'], 'Contact MAMTA SCRO in New Delhi', 'Call or email the Yamuna Vihar office for research collaboration, recruitment, exam syllabus, media and general enquiries.');
    ?>
    <section class="shell section section--compact contact-layout">
        <div class="contact-details">
            <p class="eyebrow"><span class="signal-dot"></span>NEW DELHI, INDIA</p>
            <h2>Yamuna Vihar office.</h2>
            <dl>
                <div><dt>Email</dt><dd><a href="mailto:<?= e($email) ?>"><?= e($email) ?></a></dd></div>
                <div><dt>Phone</dt><dd><a href="tel:<?= e($telephone) ?>"><?= e($phone) ?></a></dd></div>
                <div><dt>Office</dt><dd><?= e($address) ?></dd></div>
                <div><dt>Office hours</dt><dd>Monday to Saturday, 9:00 AM to 6:00 PM IST</dd></div>
                <div><dt>Email response target</dt><dd>Within 24 hours</dd></div>
            </dl>
            <?php button('https://www.google.com/maps/search/?api=1&query=' . rawurlencode($address), 'Get directions', 'outline'); ?>
            <?php if ($showLegacyLinks): ?><a class="source-link" href="https://mamtascro.org/contact.php">Original MAMTA SCRO contact page <span aria-hidden="true">↗</span></a><?php endif; ?>
        </div>
        <form class="contact-form" id="enquiry" action="contact.php#enquiry" method="post">
            <h2>Email enquiry.</h2>
            <p>Choose a topic and prepare your message. You can then open the draft in your email app to review and send it.</p>
            <?php if ($errors): ?><p role="alert" class="form-error">Review the highlighted fields.</p><?php endif; ?>
            <?php if ($draft): ?>
                <div class="form-success" role="status">Your email draft is ready. <?php button($draft, 'Open email draft'); ?></div>
            <?php endif; ?>
            <div class="form-row">
                <label>Your name
                    <input name="name" required maxlength="100" autocomplete="name" value="<?= e($values['name']) ?>"<?= isset($errors['name']) ? ' aria-invalid="true" aria-describedby="name-error"' : '' ?>>
                    <?php if (isset($errors['name'])): ?><small class="form-error" id="name-error"><?= e($errors['name']) ?></small><?php endif; ?>
                </label>
                <label>Email address
                    <input type="email" name="email" required maxlength="254" autocomplete="email" value="<?= e($values['email']) ?>"<?= isset($errors['email']) ? ' aria-invalid="true" aria-describedby="email-error"' : '' ?>>
                    <?php if (isset($errors['email'])): ?><small class="form-error" id="email-error"><?= e($errors['email']) ?></small><?php endif; ?>
                </label>
            </div>
            <label>Enquiry type
                <select name="topic"<?= isset($errors['topic']) ? ' aria-invalid="true" aria-describedby="topic-error"' : '' ?>>
                    <?php foreach ($topics as $topic): ?><option<?= $values['topic'] === $topic ? ' selected' : '' ?>><?= e($topic) ?></option><?php endforeach; ?>
                </select>
                <?php if (isset($errors['topic'])): ?><small class="form-error" id="topic-error"><?= e($errors['topic']) ?></small><?php endif; ?>
            </label>
            <label>Message
                <textarea name="message" required rows="5" maxlength="1500"<?= isset($errors['message']) ? ' aria-invalid="true" aria-describedby="message-error"' : '' ?>><?= e($values['message']) ?></textarea>
                <?php if (isset($errors['message'])): ?><small class="form-error" id="message-error"><?= e($errors['message']) ?></small><?php endif; ?>
            </label>
            <button class="button button--primary" type="submit">Prepare email draft <span aria-hidden="true">↗</span></button>
        </form>
    </section>
    <?php break;
endswitch; ?>
</main>
<footer class="site-footer">
    <div class="shell">
        <div class="footer-main">
            <div><?php brand(); ?><p><?= e($site['fullName']) ?></p></div>
            <nav aria-label="Footer navigation">
                <?php foreach ($pages as $entry): ?>
                    <?php if ($entry['path'] !== ''): ?><a href="<?= e($entry['path']) ?>"><?= e($entry['name']) ?></a><?php endif; ?>
                <?php endforeach; ?>
            </nav>
            <div class="footer-contact"><a href="mailto:<?= e($email) ?>"><?= e($email) ?></a><a href="tel:<?= e($telephone) ?>"><?= e($phone) ?></a><span>New Delhi, India</span></div>
        </div>
        <div class="footer-bottom"><span>© <?= date('Y') ?> MAMTA SCRO</span><a href="#top">Back to top ↑</a></div>
    </div>
</footer>
</body>
</html>
