// The menu's section buttons (.menu-jump, site/menu-board.njk) mark the section in view with
// aria-current. A tap already scrolls smoothly (html scroll-behavior, auto under reduced motion) and clears the
// sticky header through each section's scroll-mt. 88.js can add, remove or re-sort sections once the live menu
// loads (site-menu.md), so sections are looked up by id on every check rather than kept, and once the live menu
// is drawn the buttons themselves are rebuilt from the sections on the page: their order, their names, new ones in,
// gone ones out. The built buttons stay as they are without JS or when the feed can't be used.
//
// The section in view is the last one whose top has passed a line 35% down the screen, read from the layout once
// per animation frame while scrolling. That stays right for short sections, the gaps between them and the end of
// the page, where an IntersectionObserver band misses the last short section.
const LINE = 0.35;

let nav;
let links = [];
let current;
let lockUntil = 0;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const targetOf = (link) => document.getElementById(decodeURIComponent(link.hash.slice(1)));

function setActive(link) {
  if (link === current) return;
  current = link;
  links.forEach((el) => {
    const on = el === link;
    if (on) el.setAttribute('aria-current', 'true');
    else el.removeAttribute('aria-current');
  });
  // The bar scrolls sideways on a phone: keep the active button in it. Only the bar moves, never the page.
  if (link && nav.scrollWidth > nav.clientWidth) {
    const left = link.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2;
    nav.scrollTo({ left: Math.max(0, left), behavior: reducedMotion() ? 'auto' : 'smooth' });
  }
}

function pick() {
  if (Date.now() < lockUntil) return;
  const line = window.innerHeight * LINE;
  const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
  let found = null;
  let last = null;
  let lastTop = -Infinity;
  links.forEach((link) => {
    const el = targetOf(link);
    if (!el || el.closest('[hidden]')) return;
    const top = el.getBoundingClientRect().top;
    // 88.js may re-sort sections, so "last" is by position on the page, not by button order.
    if (top <= line && (!found || top > found.top)) found = { link, top };
    if (top > lastTop) {
      last = link;
      lastTop = top;
    }
  });
  setActive(atBottom && last ? last : found ? found.link : null);
}

// One button per drawn section, in page order, named by its heading. A section 88 added after the build has no id
// (the section template carries none), so it gets one from its 88 id.
function syncButtons() {
  const byHash = new Map(links.map((link) => [link.hash, link]));
  const next = [];
  document.querySelectorAll('[data-88-menu] section.menu-section').forEach((section) => {
    if (section.closest('[hidden]')) return;
    if (!section.id && section.dataset['88Section']) section.id = `menu-section-${section.dataset['88Section']}`;
    const title = section.querySelector('h2[data-88-field="name"]');
    const name = title && title.textContent.trim();
    if (!section.id || !name) return;
    let link = byHash.get(`#${section.id}`);
    if (!link) {
      link = document.createElement('a');
      link.className = links[0] ? links[0].className : 'menu-jump__link';
      link.href = `#${section.id}`;
    }
    if (link.textContent !== name) link.textContent = name;
    next.push(link);
  });
  if (!next.length) return;
  links.forEach((link) => {
    if (!next.includes(link)) link.remove();
  });
  next.forEach((link) => nav.appendChild(link));
  links = next;
  if (!links.includes(current)) current = undefined;
}

export function initMenuJump() {
  nav = document.querySelector('.menu-jump');
  if (!nav) return;
  links = Array.from(nav.querySelectorAll('a[href^="#"]'));

  nav.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || !targetOf(link)) return;
    lockUntil = 0;
    setActive(link);
    // Hold the tapped button while the page glides past the sections in between; scrollend releases it.
    if (!reducedMotion()) lockUntil = Date.now() + 1500;
  });

  let frame = 0;
  const schedule = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      pick();
    });
  };
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  window.addEventListener('scrollend', () => {
    lockUntil = 0;
    pick();
  });
  const onMenu = (state) => {
    if (state === 'live') syncButtons();
    current = undefined;
    schedule();
  };
  document.addEventListener('eightyeight:menu', (event) => onMenu(event.detail && event.detail.state));
  // A menu drawn before this module started (main.js waits for the stylesheets) is caught by its state attribute.
  const root = document.querySelector('[data-88-menu]');
  if (root && root.dataset['88MenuState'] === 'live') syncButtons();
  pick();
}
