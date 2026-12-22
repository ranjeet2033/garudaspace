<?php
declare(strict_types=1);

$vacancies = [
    ['Cosmologist (Scientist)', 40, 'The notice lists PhD, JRF-NET, JEST and MSc routes in cosmology or quantum astrophysics.'],
    ['Geologist (Scientist)', 30, 'Postgraduate geology or related studies, including applied and structural geology, mineralogy, geochemistry, marine studies, volcanology, earth science and environmental science.'],
    ['Aeronautics / Engineer (Scientist)', 30, 'The notice lists astronomy, astronautics, astrophysics, aviation, aerospace engineering, MTech and relevant bachelor’s routes.'],
    ['Thermodynamics Specialist (Scientist)', 30, 'Postgraduate study in chemical dynamics, electrochemistry or thermodynamics and spectroscopy. GATE and JEST are also listed.'],
    ['Assistant Scientist', 50, 'The notice lists chemistry specializations, planetology, design computing, cybersecurity, forensic science, virology and undergraduate microbiology routes.'],
    ['Technician, Assistant or Clerk', 320, 'The notice lists recognized bachelor’s degrees, BTech, MA Geography, 10+2 for clerks and ITI for technicians, along with diploma and JEE Advanced routes.'],
];

intro($pageDetails['name'], 'MAMTA SCRO careers & 2023 vacancy archive', 'The Combined Space Cosmos recruitment notice by MAMTA SCRO (Molecule Atomic Momentum Thermo and Space Cosmos Research Organization) listed 500 scientist, engineering, assistant, technician and clerical posts in New Delhi. The 2023 application window is closed.');
?>
<section class="shell section section--compact" id="recruitment-archive" aria-labelledby="recruitment-title">
    <div class="archive-heading">
        <div>
            <p class="eyebrow"><span class="signal-dot"></span>2023 RECRUITMENT ARCHIVE</p>
            <h2 id="recruitment-title">Combined Space Cosmos recruitment.</h2>
        </div>
        <span class="status-label">Applications closed</span>
    </div>
    <div class="resource-grid recruitment-status">
        <article class="information-panel"><h3>Recruitment status</h3><p>The archived notice marks applications, registration and fee payment closed.</p></article>
        <article class="information-panel"><h3>Preliminary exam</h3><p>The archived notice lists the preliminary exam as postponed and the admit card as forthcoming. Contact MAMTA SCRO for subsequent updates.</p></article>
        <article class="information-panel"><h3>Historical fees</h3><p>The notice listed ₹1,000 for GEN, OBC, SC and ST applicants and ₹650 for the category marked HP and for female applicants.</p></article>
    </div>
    <table class="recruitment-table">
        <caption>Posts and eligibility from the 2023 notice</caption>
        <thead><tr><th scope="col">Post</th><th scope="col">Openings in 2023</th><th scope="col">Eligibility listed in the notice</th></tr></thead>
        <tbody>
        <?php foreach ($vacancies as [$role, $count, $eligibility]): ?>
            <tr><th scope="row"><?= e($role) ?></th><td data-label="Openings in 2023"><?= $count ?></td><td data-label="Eligibility"><?= e($eligibility) ?></td></tr>
        <?php endforeach; ?>
        </tbody>
        <tfoot><tr><th scope="row" colspan="2">Total posts in the 2023 notice</th><td><?= array_sum(array_column($vacancies, 1)) ?></td></tr></tfoot>
    </table>
    <p class="source-link">For verification of previous recruitment records, reach out via the <a href="contact.php?topic=Careers#enquiry">MAMTA SCRO Yamuna Vihar office</a> or inspect the <a href="syllabus.php">examination syllabus</a>.</p>
</section>

<section class="closing">
    <div class="shell closing-inner">
        <h2>Recruitment enquiries.</h2>
        <div class="actions">
            <?php button('contact.php?topic=Careers#enquiry', 'Contact recruitment'); ?>
            <?php button('syllabus.php', 'View the syllabus', 'outline'); ?>
        </div>
    </div>
</section>
