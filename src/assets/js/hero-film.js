/**
 * The hero's intro film (components/hero.njk, `client.heroVideo`). It plays once,
 * muted, over the slideshow and fades out onto it; the photos then start from the
 * first one (assets/js/hero.js holds its rotation and pills until the film is done).
 *
 * Hooks: `[data-hero-intro]` (the <video>, its file in `data-src`, a phone file in
 * `data-src-mobile`) and `[data-hero-intro-skip]` (the Skip button, shown while it
 * plays). Both exist only when `client.heroVideo.src` is set; a hero without them is
 * untouched. Nothing is fetched until this runs, and the film is dropped outright
 * for reduced motion and Save-Data, so those visitors get the slideshow alone.
 *
 * Every way out (ended, error, Skip, a play() the browser refuses, a film that has
 * not started within START_TIMEOUT_MS, a dropped film) goes through finish(), which
 * marks the slider `data-hero-intro-done` and sends `hero:intro-done` on it. hero.js
 * reads either, so the order the two scripts start in does not matter.
 */
const START_TIMEOUT_MS = 8000;

export function initHeroFilm() {
  const video = document.querySelector('[data-hero-intro]');
  if (!video) return;
  const skip = document.querySelector('[data-hero-intro-skip]');
  const slider = document.getElementById('hero-slider');

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saveData = Boolean(navigator.connection && navigator.connection.saveData);
  const phone = window.matchMedia('(max-width: 767px)').matches;
  const src = (phone && video.dataset.srcMobile) || video.dataset.src;

  let done = false;
  let startTimer = null;

  function announce() {
    if (!slider) return;
    slider.setAttribute('data-hero-intro-done', '');
    slider.dispatchEvent(new CustomEvent('hero:intro-done'));
  }

  function finish() {
    if (done) return;
    done = true;
    clearTimeout(startTimer);
    video.classList.remove('is-playing');
    if (skip) skip.hidden = true;
    video.pause();
    announce();
    // Out after the fade, so the decoder and the file are released.
    setTimeout(() => {
      video.removeAttribute('src');
      video.load();
      video.remove();
      if (skip) skip.remove();
    }, 1000);
  }

  if (reduceMotion || saveData || !src) {
    done = true;
    video.remove();
    if (skip) skip.remove();
    announce();
    return;
  }

  video.addEventListener(
    'playing',
    () => {
      if (done) return;
      clearTimeout(startTimer);
      video.classList.add('is-playing');
      if (skip) skip.hidden = false;
    },
    { once: true }
  );
  video.addEventListener('ended', finish);
  video.addEventListener('error', finish);
  // The pane advances the slideshow on a click; skipping must not also do that.
  if (skip) {
    skip.addEventListener('click', (e) => {
      e.stopPropagation();
      finish();
    });
  }

  // A slow connection must not hold the photos back behind a film that never starts.
  startTimer = setTimeout(finish, START_TIMEOUT_MS);

  video.src = src;
  const started = video.play();
  if (started && started.catch) started.catch(finish);
}
