<?php
declare(strict_types=1);

$documents = [
    [
        'Main examination syllabus',
        'mamta-scro-main-syllabus.pdf',
        '4 pages',
        'Subject list for cosmology, geology, aeronautics, thermodynamics and assistant scientist roles. Topics include physics, chemistry, earth science, aerospace, mathematics, biology and general studies.',
    ],
    [
        'Preliminary exam and paper pattern',
        'mamta-scro-preliminary-papers.pdf',
        '7 pages',
        'Covers the preliminary first paper, CSAT, the mains and interview outline, and separate exam formats for assistant scientists, technicians, clerks and assistants.',
    ],
];

intro($pageDetails['name'], 'MAMTA SCRO exam syllabus & papers', 'Read or download the official MAMTA SCRO main examination syllabus PDF and preliminary exam paper pattern covering physics, cosmology, earth science, aerospace engineering, thermodynamics and CSAT.');
?>
<section class="shell section section--compact" aria-labelledby="syllabus-documents">
    <div class="archive-heading"><h2 id="syllabus-documents">Syllabus documents.</h2></div>
    <div class="document-grid">
        <?php foreach ($documents as [$name, $file, $pagesLabel, $description]): ?>
        <article class="information-panel document-card">
            <p class="eyebrow">PDF <span aria-hidden="true">·</span> <?= e($pagesLabel) ?></p>
            <h3><?= e($name) ?></h3>
            <p><?= e($description) ?></p>
            <div class="actions">
                <a class="button button--primary" href="assets/documents/<?= e($file) ?>" aria-label="Open <?= e($name) ?> PDF">Open PDF <span aria-hidden="true">↗</span></a>
                <a class="button button--outline" href="assets/documents/<?= e($file) ?>" download aria-label="Download <?= e($name) ?> PDF">Download <span aria-hidden="true">↓</span></a>
            </div>
        </article>
        <?php endforeach; ?>
    </div>
    <div class="archive-heading" style="margin-top:clamp(28px,4vw,48px)"><h2 id="syllabus-subjects">Subjects covered across roles.</h2></div>
    <div class="feature-grid">
        <article class="feature"><p class="eyebrow">SCIENTIST ROLES</p><h3>Cosmology &amp; Physics</h3><p>Astrophysics, quantum mechanics, dark matter, spectroscopy, electromagnetic theory and mathematical methods for Cosmologist and Assistant Scientist roles.</p></article>
        <article class="feature"><p class="eyebrow">ENGINEERING &amp; EARTH</p><h3>Aerospace &amp; Geology</h3><p>Aerodynamics, rocket thermodynamics, structural &amp; applied geology, planetary surface studies and fluid mechanics for Aeronautics and Geologist posts.</p></article>
        <article class="feature"><p class="eyebrow">COMMON PATTERN</p><h3>Preliminary &amp; CSAT</h3><p>General studies, reasoning, scientific aptitude and role-specific technical sections detailed in the 7-page preliminary exam format PDF.</p></article>
    </div>
</section>

<section class="closing">
    <div class="shell closing-inner">
        <h2>Syllabus and exam enquiries.</h2>
        <div class="actions">
            <?php button('contact.php?topic=Syllabus%20enquiry#enquiry', 'Ask MAMTA SCRO'); ?>
            <?php button('careers.php#recruitment-archive', 'View the vacancy archive', 'outline'); ?>
        </div>
    </div>
</section>
