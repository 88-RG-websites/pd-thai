import { initFooter } from './footer.js';
import { initFormDialog } from './form-dialog.js';
import { initHeader } from './header.js';
import { initCarousel } from './carousel.js';
import { initGallery } from './gallery.js';
import { initHero } from './hero.js';
import { initHeroVideo } from './hero-video.js';
import { initHeroFilm } from './hero-film.js';
import { initMapLoader } from './map-loader.js';
import { initReviews } from './reviews.js';
import { initOrderCarousel } from './order-carousel.js';
import { initScrollReveal } from './scroll-reveal.js';
import { initMenuJump } from './menu-jump.js';
import { initNavDropdowns } from './nav-dropdowns.js';

function initAll() {
  initFooter();
  initHeader();
  initCarousel();
  initGallery();
  initHero();
  initHeroVideo();
  // After initHero: it drops the film's hold the moment the film is done.
  initHeroFilm();
  initMapLoader();
  initReviews();
  initOrderCarousel();
  initScrollReveal();
  initMenuJump();
  initNavDropdowns();
  initFormDialog();
}

// Several modules read layout as they start (sizes, scroll offsets, computed
// styles). Firefox warns, and can paint unstyled content, when that happens
// while a stylesheet is still loading, so start only once every stylesheet
// link has its sheet. Normally they all do by the time this module runs and
// this is a plain call; it waits only for a sheet added late (a client's
// head_extra, say). A link with no href (it never fires load) or whose media
// does not apply is not waited for, and a 4s cap keeps a stuck request from
// leaving the page without its scripts.
function whenStylesLoaded(run) {
  const waiting = Array.from(document.querySelectorAll('link[rel~="stylesheet"]')).filter(
    (link) => link.getAttribute('href') && !link.sheet && !link.disabled && (!link.media || window.matchMedia(link.media).matches)
  );
  if (!waiting.length) {
    run();
    return;
  }
  let left = waiting.length;
  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    run();
  };
  const settle = () => {
    left -= 1;
    if (left === 0) start();
  };
  waiting.forEach((link) => {
    link.addEventListener('load', settle, { once: true });
    link.addEventListener('error', settle, { once: true });
  });
  setTimeout(start, 4000);
}

// A module script runs once the document is parsed, so normally this starts
// at once instead of waiting for DOMContentLoaded (which also waits for every
// deferred script, 88.js included).
function boot() {
  whenStylesLoaded(initAll);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
