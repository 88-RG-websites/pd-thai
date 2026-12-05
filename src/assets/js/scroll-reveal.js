/**
 * Reveals [data-reveal] elements (fade/slide) as they scroll into view.
 * Progressive enhancement: elements are only hidden once JS adds the
 * `js-reveal` class to <html>, so content stays visible without JS.
 */
export function initScrollReveal() {
  // Tells the fallback in base.njk that reveal handling is live, so it
  // won't strip the hiding class out from under us.
  window.__scrollRevealReady = true;

  const elements = document.querySelectorAll('[data-reveal]');
  if (!elements.length) return;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!('IntersectionObserver' in window) || prefersReducedMotion) {
    elements.forEach((el) => el.classList.add('is-revealed'));
    return;
  }

  const reveal = (obs) => (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-revealed');
        obs().unobserve(entry.target);
      }
    });
  };

  const observer = new IntersectionObserver(reveal(() => observer), {
    threshold: 0.15,
    rootMargin: '0px 0px -10% 0px',
  });

  // [data-reveal-early]: photo tiles. A tall tile (850px on a 1900px-wide
  // gallery) waited for 15% of itself to clear the bottom 10% of the screen,
  // so a row starting near the fold sat blank as an empty band (Counter
  // Culture, 2026-12-03). These start their fade just before they enter.
  const early = new IntersectionObserver(reveal(() => early), {
    threshold: 0,
    rootMargin: '0px 0px 15% 0px',
  });

  elements.forEach((el) => (el.hasAttribute('data-reveal-early') ? early : observer).observe(el));
}
