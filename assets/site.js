const menu = document.querySelector('.menu-toggle');
const nav = document.querySelector('.primary-nav');

if (menu && nav) {
    const setMenuOpen = (open) => {
        menu.setAttribute('aria-expanded', String(open));
        nav.classList.toggle('is-open', open);
    };
    menu.addEventListener('click', () => setMenuOpen(menu.getAttribute('aria-expanded') !== 'true'));
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && nav.classList.contains('is-open')) {
            setMenuOpen(false);
            menu.focus();
        }
    });
    document.addEventListener('click', (event) => {
        if (!menu.contains(event.target) && !nav.contains(event.target)) setMenuOpen(false);
    });
}

const gallery = Array.from(document.querySelectorAll('[data-gallery]'));
const dialog = document.querySelector('.gallery-dialog');

if (dialog && typeof dialog.showModal === 'function') {
    const enlarged = dialog.querySelector('img');
    const caption = dialog.querySelector('figcaption');
    const count = dialog.querySelector('[data-gallery-count]');
    const modelLink = dialog.querySelector('[data-gallery-model]');
    let current = 0;
    let opener;

    function showImage(index) {
        current = (index + gallery.length) % gallery.length;
        const link = gallery[current];
        enlarged.src = link.href;
        enlarged.alt = link.querySelector('img').alt;
        caption.textContent = link.dataset.caption;
        modelLink.href = link.dataset.modelLink;
        count.textContent = (current + 1) + ' / ' + gallery.length;
    }

    gallery.forEach((link, index) => link.addEventListener('click', (event) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        opener = link;
        showImage(index);
        dialog.showModal();
    }));

    dialog.querySelector('.gallery-close').addEventListener('click', () => dialog.close());
    dialog.querySelector('[data-gallery-prev]').addEventListener('click', () => showImage(current - 1));
    dialog.querySelector('[data-gallery-next]').addEventListener('click', () => showImage(current + 1));
    dialog.addEventListener('click', (event) => {
        if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowLeft') showImage(current - 1);
        if (event.key === 'ArrowRight') showImage(current + 1);
    });
    dialog.addEventListener('close', () => opener?.focus());
}

// Header glassmorphism + scroll progress bar
const header = document.querySelector('.site-header');
const progressFill = document.querySelector('.scroll-progress span');
let scrollFrame = 0;

function updateScrollChrome() {
    scrollFrame = 0;
    const scrollTop = window.scrollY || 0;
    if (header) header.classList.toggle('is-scrolled', scrollTop > 28);
    if (progressFill) {
        const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        progressFill.style.transform = 'scaleX(' + Math.min(1, Math.max(0, scrollTop / maxScroll)).toFixed(4) + ')';
    }
}

window.addEventListener('scroll', () => {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScrollChrome);
}, { passive: true });
updateScrollChrome();

// Universal scroll-reveal across all pages
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const revealTargets = Array.from(document.querySelectorAll(
    '.index-link, .feature, .resource-link, .information-panel, .editorial-image, .image-card, .document-card, .leader, .team-roster li, .viewer-notes, .contact-details, .contact-form'
));

if (revealTargets.length && !reducedMotion.matches && 'IntersectionObserver' in window) {
    revealTargets.forEach((el, idx) => {
        el.classList.add('reveal-item');
        el.style.setProperty('--reveal-delay', ((idx % 4) * 55) + 'ms');
    });
    const revealObserver = new IntersectionObserver((entries) => {
        for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            entry.target.classList.add('is-revealed');
            revealObserver.unobserve(entry.target);
        }
    }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
    revealTargets.forEach((el) => revealObserver.observe(el));
}

// Subtle 3D tilt hover on cards for desktop pointer devices
if (!reducedMotion.matches && matchMedia('(pointer: fine)').matches) {
    const tiltCards = document.querySelectorAll('.feature, .resource-link, .document-card, .image-card');
    tiltCards.forEach((card) => {
        card.addEventListener('pointermove', (event) => {
            const rect = card.getBoundingClientRect();
            const nx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
            const ny = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
            card.style.setProperty('--tilt-x', (-ny * 3.2).toFixed(2) + 'deg');
            card.style.setProperty('--tilt-y', (nx * 3.8).toFixed(2) + 'deg');
            card.style.setProperty('--glow-x', ((nx * 0.5 + 0.5) * 100).toFixed(1) + '%');
            card.style.setProperty('--glow-y', ((ny * 0.5 + 0.5) * 100).toFixed(1) + '%');
        }, { passive: true });
        card.addEventListener('pointerleave', () => {
            card.style.removeProperty('--tilt-x');
            card.style.removeProperty('--tilt-y');
        });
    });
}
