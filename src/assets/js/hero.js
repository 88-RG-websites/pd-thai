/**
 * Hero slideshow: crossfades `.hero-slide`s inside #hero-slider.
 *
 * Markup that is only the slider (every site built before the v2 kit) gets the
 * plain rotation. The kit's extras switch on from the markup, never from the
 * script, so an old hero is untouched:
 *   - `[data-hero-pills]` (inside the `.hero-pane`): one `.hero-pill` button per
 *     slide is built into it; the current pill's bar runs for the delay, so it
 *     is the countdown. With pills present the photo pane also advances on a
 *     click (links and buttons keep their own job).
 *   - `[data-hero-copy]` (one per slide, in the pane): the line that rotates
 *     with its photo; the showing one carries `is-active`.
 *   - `data-hero-delay="5000"` on the slider or an ancestor: ms per slide (4000 when absent, as before the kit).
 *   - `[data-hero-pause]` (a button in the pane): a play/pause toggle, nothing more. Paused
 *     stops the timer and freezes the pill's bar on the current photo; clicking a pill or
 *     the photograph still moves on, and the show stays paused there. Starts paused under
 *     prefers-reduced-motion. `aria-pressed` is true while paused.
 *   - `[data-hero-intro]` (the intro film, in the pane; assets/js/hero-film.js): the show is
 *     held on photo 1 while it plays, with the pills hidden and the pane inert to clicks;
 *     when the film is done (`hero:intro-done` on the slider, or `data-hero-intro-done` already
 *     set on it) the show starts from the first photo. Without that element none of this runs.
 * The showing slide always carries `is-active` (the CSS push-in keys off it)
 * and the slider carries `is-rotating` once the script owns it.
 */
export function initHero() {
  const heroSlider = document.getElementById('hero-slider');
  if (!heroSlider) return;

  const slides = heroSlider.querySelectorAll('.hero-slide');
  if (slides.length <= 1) return;

  // Slides after the first ship with data-src so they don't compete with the
  // LCP image (see the comment in components/hero.njk). The whole set is
  // promoted once the page has loaded, well before the first rotation; a slide
  // whose turn comes sooner is promoted by goTo itself.
  function loadSlide(root) {
    root.querySelectorAll('source[data-srcset]').forEach((source) => {
      source.srcset = source.dataset.srcset;
      source.removeAttribute('data-srcset');
    });
    root.querySelectorAll('img[data-src]').forEach((img) => {
      img.src = img.dataset.src;
      img.removeAttribute('data-src');
    });
  }

  if (document.readyState === 'complete') {
    loadSlide(heroSlider);
  } else {
    window.addEventListener('load', () => loadSlide(heroSlider), { once: true });
  }

  const configured = Number(heroSlider.closest('[data-hero-delay]')?.dataset.heroDelay);
  const DELAY = configured > 0 ? configured : 4000;
  let currentSlide = 0;
  let timer;

  const pane = heroSlider.closest('.hero-pane') || heroSlider.parentElement;
  const pillRow = pane ? pane.querySelector('[data-hero-pills]') : null;
  // The copy that rotates with each photo (one [data-hero-copy] per slide).
  const copies = pane ? pane.querySelectorAll('[data-hero-copy]') : [];

  // One pill per photo (styled in styles.scss). Clicking one jumps there.
  const pills = pillRow
    ? [...slides].map((_, i) => {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'hero-pill';
        pill.setAttribute('aria-label', `Show photo ${i + 1} of ${slides.length}`);
        pill.innerHTML = '<span class="hero-pill-track"><span class="hero-pill-bar"></span></span>';
        pill.addEventListener('click', () => {
          if (i !== currentSlide) goTo(i);
        });
        pillRow.appendChild(pill);
        return pill;
      })
    : [];
  if (pillRow) {
    pillRow.style.setProperty('--hero-delay', `${DELAY}ms`);
    if (!pillRow.hasAttribute('role')) pillRow.setAttribute('role', 'group');
    if (!pillRow.hasAttribute('aria-label')) pillRow.setAttribute('aria-label', 'Hero photos');
  }

  // The intro film holds the show: photo 1 stays up (its push-in and the pills' fill
  // wait too, so they start when the film is gone), nothing rotates.
  let held = Boolean(pane && pane.querySelector('[data-hero-intro]')) && !heroSlider.hasAttribute('data-hero-intro-done');

  function showSlide(index) {
    slides.forEach((slide, i) => {
      slide.style.opacity = i === index ? '1' : '0';
      slide.classList.toggle('is-active', i === index && !held);
    });
    copies.forEach((copy, i) => {
      copy.classList.toggle('is-active', i === index);
    });
    pills.forEach((pill, i) => {
      pill.setAttribute('aria-current', i === index && !held ? 'true' : 'false');
    });
  }
  // Read the first photo's box before marking it active, so the browser has a
  // computed style to transition from and the push-in runs from load. (main.js
  // starts this only once every stylesheet has loaded, so the read is safe.)
  const firstImg = slides[0].querySelector('img');
  if (firstImg) firstImg.getBoundingClientRect();
  showSlide(0);
  heroSlider.classList.add('is-rotating');

  // The one slide a change is waiting on: { img, onLanded }. A newer request
  // replaces it, so repeated clicks never stack listeners.
  let waiting = null;

  function stopWaiting() {
    if (!waiting) return;
    waiting.img.removeEventListener('load', waiting.onLanded);
    waiting.img.removeEventListener('error', waiting.onLanded);
    waiting = null;
  }

  // Calls `ready` once slide `index`'s photo can be shown, at once when it
  // can already. Deferred slides start downloading at the load event, and on
  // a slow connection a hero photo can still be in flight when its turn
  // comes; fading to it then would show an empty pane, so the change waits
  // for the photo to land (or fail: a broken image advances as it always
  // did, rather than stalling the rotation).
  //
  // `complete` alone is not the test: an <img> with no src yet is also
  // complete, which faded to a blank slide when the turn came before the
  // load event. So an image only counts as in flight when it has a src and
  // is not complete; an img that never gets a src has nothing to wait for.
  function whenLoaded(index, ready) {
    stopWaiting();
    const slide = slides[index];
    // Promote this slide's photo now if the load event has not yet (a click
    // before the page finished loading, or a very short delay).
    loadSlide(slide);
    const img = slide.querySelector('img');
    if (!img || !img.getAttribute('src') || img.complete) {
      ready();
      return;
    }
    const onLanded = () => {
      stopWaiting();
      ready();
    };
    waiting = { img, onLanded };
    img.addEventListener('load', onLanded);
    img.addEventListener('error', onLanded);
  }

  // Play/pause toggle (see the header). `paused` gates schedule(), so every
  // path that moves the show (timer, pill, click) lands on one rule.
  const pauseBtn = pane ? pane.querySelector('[data-hero-pause]') : null;
  let paused = Boolean(pauseBtn) && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function setPaused(next) {
    paused = next;
    heroSlider.classList.toggle('is-paused', paused);
    if (pillRow) pillRow.classList.toggle('is-paused', paused);
    if (pauseBtn) {
      pauseBtn.setAttribute('aria-pressed', paused ? 'true' : 'false');
      pauseBtn.setAttribute('aria-label', paused ? 'Play the photo slideshow' : 'Pause the photo slideshow');
    }
    if (paused) {
      clearTimeout(timer);
    } else if (!held) {
      // Resuming gives the current photo a fresh, full wait; the pill's bar is
      // restarted so it counts the same time.
      restartPill();
      schedule();
    }
  }

  // Replays the current pill's fill from empty so the bar and the timer agree.
  function restartPill() {
    const pill = pills[currentSlide];
    if (!pill) return;
    pill.setAttribute('aria-current', 'false');
    void pill.offsetWidth;
    pill.setAttribute('aria-current', 'true');
  }

  // One timer, restarted on every change, so the pill's bar and the next
  // advance start together however the slide was chosen.
  function schedule() {
    clearTimeout(timer);
    if (paused) return;
    timer = setTimeout(() => goTo((currentSlide + 1) % slides.length), DELAY);
  }

  // Show a slide as soon as its photo is there, then restart the timer. The
  // timer is off while waiting, so a slow photo is not raced by the next turn.
  function goTo(index) {
    clearTimeout(timer);
    whenLoaded(index, () => {
      currentSlide = index;
      showSlide(index);
      schedule();
    });
  }
  if (held) {
    if (pillRow) {
      pillRow.classList.add('is-waiting');
      pillRow.inert = true;
    }
    heroSlider.addEventListener(
      'hero:intro-done',
      () => {
        if (!held) return;
        held = false;
        if (pillRow) {
          pillRow.classList.remove('is-waiting');
          pillRow.inert = false;
          // The pills were cleared while held, so setting the current one now starts its
          // bar from empty; the reflow makes that a fresh run rather than a no-op.
          void pillRow.offsetWidth;
        }
        currentSlide = 0;
        showSlide(0);
        schedule();
      },
      { once: true }
    );
  } else {
    schedule();
  }

  if (pauseBtn) {
    pauseBtn.addEventListener('click', () => setPaused(!paused));
    if (paused) setPaused(true);
    // While the intro film plays there is nothing to pause: show it once the show runs.
    if (held) {
      pauseBtn.inert = true;
      heroSlider.addEventListener(
        'hero:intro-done',
        () => {
          pauseBtn.inert = false;
          pauseBtn.hidden = false;
        },
        { once: true }
      );
    } else {
      pauseBtn.hidden = false;
    }
  }

  // With the kit's pills present, clicking the photograph moves to the next
  // slide. Buttons and links (the pills and the hero CTAs among them) keep
  // their own job, and a drag that selected text is not a click. Without
  // pills the pane stays inert, as it was.
  if (pillRow) {
    pane.addEventListener('click', (event) => {
      if (held) return;
      if (event.target.closest('a, button')) return;
      if (window.getSelection && String(window.getSelection())) return;
      goTo((currentSlide + 1) % slides.length);
    });
  }
}
