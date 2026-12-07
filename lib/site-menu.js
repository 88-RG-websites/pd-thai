// The 88 site menu feed (GET /restaurants/:id-or-slug/api/menu, schema_version 1)
// turned into the shape src/_includes/site/menu-board.njk draws. One copy of the
// rules, shared by the build (src/_data/menu.js), `npm run menu:refresh` and the
// parity check (scripts/menu-parity.mjs). Lifted from the Asian Fusion and
// 3-and-out pilots, minus every per-site section style. In the browser 88.js
// re-reads the same feed and patches the built page through its data-88-* marks
// (rg_new docs/site_menu_api.md); priceText() below prints byte for byte what its
// priceText() prints, so a refresh changes nothing that did not change in 88.
//
// 88 owns the facts: names, prices, descriptions, section and dish order, photos.
// The site owns the look and what exists only here (src/_data/menuOverlay.js).
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');

const SCHEMA_VERSION = 1;
// The URL the site serves a downloaded feed photo at (copied from the image dir by .eleventy.js).
const PHOTO_PATH = '/menu-photos/';
const PRODUCTION_ORIGIN = 'https://88restaurants.com';

const hostOf = (url) => new URL(url).hostname.replace(/^www\./, '');

const itemsOf = (feed) =>
  (feed.schedules || []).flatMap((schedule) => (schedule.sections || []).flatMap((section) => section.items || []));

// Where the feed comes from. EIGHTY_EIGHT_ORIGIN / EIGHTY_EIGHT_ID point a preview
// build at another 88 (staging); lib/site.js reads the same two variables for every
// platform URL. `id` may be a numeric id or a restaurant slug: link prospects by SLUG
// (site-menu.md), because after a staging refresh a numeric id is some real
// restaurant's. MENU_FEED_URL overrides the whole URL (a local 88).
function feedSource(clientId) {
  const origin = (process.env.EIGHTY_EIGHT_ORIGIN || PRODUCTION_ORIGIN).replace(/\/+$/, '');
  const id = process.env.EIGHTY_EIGHT_ID || clientId || '';
  return { origin, id, url: process.env.MENU_FEED_URL || (id ? `${origin}/restaurants/${id}/api/menu` : '') };
}

// Why a feed can't be used, or null. Empty counts as unusable: a site must never
// publish a blank menu because 88 had none yet (or lost it).
function feedProblem(feed, domain) {
  if (!feed || typeof feed !== 'object') return 'not a JSON object';
  if (feed.schema_version !== SCHEMA_VERSION) return `schema_version ${feed.schema_version}, expected ${SCHEMA_VERSION}`;
  let want;
  try {
    want = hostOf(domain);
  } catch (e) {
    return `this site has no usable client.domain (${JSON.stringify(domain)})`;
  }
  const got = feed.restaurant && feed.restaurant.website_domain;
  if (got !== want) return `feed is for ${got}, this site is ${want}`;
  if (itemsOf(feed).length === 0) return 'no items';
  return null;
}

// rg_new app/javascript/embed/menu.js money() and priceText(), same strings.
const money = (cents) => `$${(cents / 100).toFixed(2)}`;
function priceText(item) {
  if (item.market_price) return 'Market Price';
  if (item.sizes && item.sizes.length) {
    return item.sizes.map((size) => (size.price_cents ? `${size.name} ${money(size.price_cents)}` : size.name)).join(' · ');
  }
  return item.price_cents ? money(item.price_cents) : '';
}

// <item id>-<first 8 of the MD5>.<ext>: a new photo gets a new name, an unchanged
// one is never downloaded again.
function photoFile(item) {
  const image = item.image;
  if (!image || !image.digest || !image.url) return null;
  const ext = (path.extname(new URL(image.url).pathname) || '.jpg').toLowerCase();
  return `${item.id}-${image.digest.slice(0, 8)}${ext}`;
}

const slugify = (text) =>
  String(text)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'section';

// The overlay with every key defaulted, so a site that has no menuOverlay.js, or an
// old one, still builds.
const withDefaults = (overlay) => ({
  showPrices: true,
  intro: '',
  notes: [],
  sections: {},
  items: {},
  ...(overlay || {}),
});

function toMenu(feed, rawOverlay, { imageDir, warn = () => {} } = {}) {
  const overlay = withDefaults(rawOverlay);
  const usedOverlayItems = new Set();
  // ids already on the page: the layout's <main id="main"> and the board's own h1, plus (below) every
  // schedule wrapper, so a section named "Main" or "Lunch" cannot make a duplicate id.
  const usedIds = new Set(['main', 'menu-title']);
  const uniqueId = (wanted) => {
    let id = wanted;
    for (let n = 2; usedIds.has(id); n += 1) id = `${wanted}-${n}`;
    usedIds.add(id);
    return id;
  };

  const item = (raw) => {
    const extra = overlay.items[raw.name] || {};
    if (overlay.items[raw.name]) usedOverlayItems.add(raw.name);
    const file = photoFile(raw);
    const downloaded = file && imageDir && fs.existsSync(path.join(imageDir, file));
    const photo = downloaded
      ? {
          image: PHOTO_PATH + file,
          // 88.js compares this with the feed's photo and swaps the src only when 88's photo changed.
          imageKey: `${raw.image.id}-${raw.image.digest}`,
          imageWidth: raw.image.width || 800,
          imageHeight: raw.image.height || 600,
          alt: raw.name,
        }
      : extra.image
        ? { image: extra.image, imageWidth: extra.imageWidth || 800, imageHeight: extra.imageHeight || 600, alt: extra.alt || raw.name }
        : { image: null };
    return { id: raw.id, name: raw.name, desc: raw.description || '', price: priceText(raw), badge: extra.badge || '', ...photo };
  };

  const schedules = [];
  const sections = [];
  for (const schedule of feed.schedules) {
    const drawn = { id: schedule.id, name: schedule.name, slug: uniqueId(slugify(schedule.name)), sections: [] };
    for (const raw of schedule.sections || []) {
      const look = overlay.sections[raw.name] || {};
      const section = {
        id: uniqueId(look.id || slugify(raw.name)),
        feedId: raw.id,
        title: raw.name,
        note: raw.description || '',
        items: (raw.items || []).map(item),
      };
      drawn.sections.push(section);
      sections.push(section);
    }
    schedules.push(drawn);
  }

  for (const name of Object.keys(overlay.items)) {
    if (!usedOverlayItems.has(name)) warn(`overlay item "${name}" matches no item in the feed`);
  }
  for (const name of Object.keys(overlay.sections)) {
    if (!feed.schedules.some((s) => (s.sections || []).some((x) => x.name === name))) {
      warn(`overlay section "${name}" matches no section in the feed`);
    }
  }

  return {
    source: 'site',
    // The website domain the feed was checked against; 88.js refuses a feed for any other.
    domain: feed.restaurant.website_domain,
    showPrices: overlay.showPrices,
    intro: overlay.intro,
    notes: overlay.notes,
    schedules,
    sections,
  };
}

// menuOverlay.js is seeded: a site that never got one still builds (every key defaults).
function loadOverlay() {
  try {
    return withDefaults(require('../src/_data/menuOverlay.js'));
  } catch (e) {
    if (e.code !== 'MODULE_NOT_FOUND') throw e;
    return withDefaults();
  }
}

// The dropdown under a nav item marked `children: 'siteMenus'` (lib/site.js resolves it
// before any template reads client.nav). One entry per menu (schedule) the site can
// link to, or [] when there is nothing to choose between: the caller then keeps a plain
// link. Sources, in order: the committed feed (the site draws its own /menus/ board, so
// a menu's link is that board's anchor, the same slug toMenu() gave it; with the menu
// subdomain on, 88's own page for the schedule), then client.menuPages on the menu
// subdomain. No feed and no menuPages: [].
//   feed          the parsed menu-cache.json, or null
//   menuLink      lib/site.js menuLinks() builder for this site
//   menuSubdomain / menuPages / domain   from the client's data
function navMenuChildren({ feed, menuLink, menuSubdomain, menuPages, domain, overlay, imageDir: dir }) {
  let children = [];
  if (feed && !feedProblem(feed, domain)) {
    const drawn = toMenu(feed, overlay || loadOverlay(), { imageDir: dir || imageDir() }).schedules;
    children = feed.schedules
      .map((schedule, i) => ({
        label: schedule.name,
        href: menuSubdomain && schedule.slug ? menuLink(schedule.slug, schedule.id) : `/menus/#${drawn[i].slug}`,
      }))
      .filter((child) => child.label);
  } else if (menuSubdomain && Array.isArray(menuPages)) {
    children = menuPages.filter((page) => page && page.name && page.slug).map((page) => ({ label: page.name, href: menuLink(page.slug, page.scheduleId) }));
  }
  // One menu is not a choice: the nav item stays the plain link it already is.
  return children.length > 1 ? children : [];
}

// The committed feed (menu-cache.json, or MENU_FEED_FILE for a one-off build), or null when
// there is none or it cannot be read. Never throws: src/_data/menu.js is the one that fails the
// build on a bad feed, and a nav item must still build as a plain link.
function cachedFeed() {
  const file = process.env.MENU_FEED_FILE || path.join(ROOT, 'menu-cache.json');
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    return null;
  }
}

// Where `npm run menu:refresh` downloads feed photos (untracked), and where a build reads them.
const imageDir = () => process.env.MENU_IMAGE_DIR || path.join(ROOT, '.menu-images');

module.exports = {
  PHOTO_PATH,
  feedSource,
  feedProblem,
  itemsOf,
  photoFile,
  priceText,
  toMenu,
  loadOverlay,
  imageDir,
  navMenuChildren,
  cachedFeed,
};
