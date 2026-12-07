// Turns a client's raw data object (src/_data/client.js in every site built
// from this template) into the full, template-consumed `client` object.
//
// This is the one place the plumbing formulas live: the 88restaurants URL
// shapes, the menu-subdomain link builder, and the hours-schedule flattener
// that both the visible hours rows and the schema block read from. A client
// site's own client.js stays data (copy, ids, per-client toggles) and never
// re-derives any of this itself.
//
// Zero dependencies, CommonJS — this file is required directly by
// src/_data/client.js (via a relative `../../lib/site` path from every site
// built on the template, template included) and by the upgrade tool's tests,
// so it must never assume anything beyond core Node.
//
// Precedence for anything under `urls`: a derived default first (built from
// `id`/`domain`/`menuSubdomain` alone), then whatever the client's own
// client.js set (so an off-platform `urls.order`/`urls.reserve` — a Toast
// link, say — wins), then, last, the handful of keys the template always
// owns regardless of what a client file says (`menus`, `menusAbsolute`,
// `menuPagesAbsolute`, `embedScript`) — those follow the CURRENT template's
// own menu-linking scheme, not a value frozen into an old client.js.
//
// `client.js` files across the fleet also carry defaults for keys that
// didn't exist when they were written (no `seo`, no `forms`, no `urls` at
// all in the oldest ones). This module fills every one of those in so an old
// client.js still builds cleanly against a newer template, rather than
// throwing partway through eleventyComputed.js/faq.js/the schema block.

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// "2:00pm" / "2:00 PM" -> "14:00". schema.org's OpeningHoursSpecification
// wants 24h "HH:MM"; hoursSchedule rows are written the way a guest reads
// them, 12h, with or without a space before am/pm.
const to24h = (time) => {
  const m = /^(\d{1,2}):(\d{2})\s*(am|pm)$/i.exec(String(time).trim());
  if (!m) return null;
  let hour = Number(m[1]) % 12;
  if (m[3].toLowerCase() === 'pm') hour += 12;
  return `${String(hour).padStart(2, '0')}:${m[2]}`;
};

// "11:30am - 2:00pm" -> ["11:30", "14:00"]
const parseWindow = (range) => {
  const [opens, closes] = String(range).split(' - ').map(to24h);
  return opens && closes ? [opens, closes] : null;
};

// Day names a hoursSchedule row may use, full or abbreviated, any case, with
// or without a trailing period. Index = position in WEEKDAYS (Monday first).
const DAY_ABBR = { mon: 0, tue: 1, tues: 1, wed: 2, weds: 2, thu: 3, thur: 3, thurs: 3, fri: 4, sat: 5, sun: 6 };
const dayIndex = (word) => {
  const t = String(word).trim().toLowerCase().replace(/\.$/, '');
  const full = WEEKDAYS.findIndex((d) => d.toLowerCase() === t);
  if (full !== -1) return full;
  return Object.prototype.hasOwnProperty.call(DAY_ABBR, t) ? DAY_ABBR[t] : -1;
};

// A `day` label -> sorted weekday indexes (0 = Monday), or null when any part
// of it is not a day. Reads "Friday", "Mon - Thu", "Mon-Thu" (hyphen, en or
// em dash, spaces or none), lists ("Fri & Sat", "Mon, Wed and Fri",
// "Mon-Wed, Sun"), "Daily", and a range that wraps the week ("Fri - Mon").
const parseDays = (label) => {
  const text = String(label == null ? '' : label).trim();
  if (/^(daily|every\s*day)$/i.test(text)) return [0, 1, 2, 3, 4, 5, 6];
  const out = new Set();
  for (const part of text.split(/\s*(?:&|,|\band\b)\s*/i)) {
    if (!part) continue;
    const ends = part.split(/\s*[-\u2013\u2014]\s*|\s+(?:to|through|thru)\s+/i);
    if (ends.length > 2) return null;
    const from = dayIndex(ends[0]);
    const to = ends.length === 2 ? dayIndex(ends[1]) : from;
    if (from === -1 || to === -1) return null;
    for (let i = from; ; i = (i + 1) % 7) {
      out.add(i);
      if (i === to) break;
    }
  }
  return out.size ? [...out].sort((a, b) => a - b) : null;
};

// Flattens a `{ day, lunch, dinner }` row schedule into one entry per (set of
// days sharing an identical window, opens, closes) — what schema.org's array
// form of OpeningHoursSpecification wants. A day covered by two windows
// (lunch + dinner) gets two entries; a day covered by neither is closed and
// is never emitted. A row this can't parse (an old client's prose, "Closed",
// a `day` that is not a day) is skipped with a warning rather than thrown.
const flattenHours = (schedule) => {
  const byWindow = new Map(); // "opens|closes" -> { opens, closes, days: Set }
  for (const row of schedule) {
    const days = parseDays(row.day);
    if (!days) {
      if (row.lunch || row.dinner) console.warn(`[hours] could not read the day "${row.day}", skipped`);
      continue;
    }
    for (const key of ['lunch', 'dinner']) {
      if (!row[key]) continue;
      const window = parseWindow(row[key]);
      if (!window) {
        console.warn(`[hours] could not parse "${row[key]}" on "${row.day}", skipped`);
        continue;
      }
      const [opens, closes] = window;
      const windowKey = `${opens}|${closes}`;
      if (!byWindow.has(windowKey)) byWindow.set(windowKey, { opens, closes, days: new Set() });
      days.forEach((d) => byWindow.get(windowKey).days.add(WEEKDAYS[d]));
    }
  }
  return [...byWindow.values()].map(({ opens, closes, days }) => ({
    days: WEEKDAYS.filter((d) => days.has(d)), // stable week order, de-duplicated
    opens,
    closes,
  }));
};

// "4:30pm" -> { h: 4, m: '30', x: 'pm' }; null when it is not a clock time.
const clock = (text) => {
  const m = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i.exec(String(text).trim());
  return m ? { h: Number(m[1]), m: m[2] || '00', x: m[3].toLowerCase() } : null;
};
const clockText = (t) => `${t.h}${t.m === '00' ? '' : `:${t.m}`}${t.x}`;

// "4:30pm - 11:30pm" -> "4:30pm – 11:30pm" (en dash, plain spaces, ":00"
// dropped, both meridiems kept). Anything that is not "<time> - <time>"
// ("Breakfast 6:30am - 11:30am", "By reservation") passes through as written.
const timeRange = (text) => {
  const parts = String(text).trim().split(/\s*[-\u2013\u2014]\s*/);
  const from = parts.length === 2 && clock(parts[0]);
  const to = parts.length === 2 && clock(parts[1]);
  return from && to ? `${clockText(from)} \u2013 ${clockText(to)}` : String(text).trim();
};

const CLOSED = /^closed\b/i;
const SHORT_DAY = (i) => WEEKDAYS[i].slice(0, 3);
const spanLabel = (first, last, name) => {
  const count = last - first + 1;
  if (count === 7) return 'Daily';
  if (count === 1) return name(first);
  return count === 2 ? `${name(first)} & ${name(last)}` : `${name(first)}\u2013${name(last)}`;
};

// What one schedule row says about its days: { text, closed }. Lunch and
// dinner windows join with ", "; a window that reads "Closed" is not a window
// (hola-tapas writes Sunday's dinner as "Closed"); a row with no window falls
// back to a free-text `time`/`hours`, then to its `note`/`display`, and a row
// with nothing at all is closed.
const rowHours = (row) => {
  const windows = [row.lunch, row.dinner].filter(Boolean);
  const open = windows.filter((w) => !CLOSED.test(String(w).trim()));
  if (open.length) return { text: open.map(timeRange).join(', '), closed: false };
  if (windows.length) return { text: 'Closed', closed: true };
  const free = row.time || row.hours;
  if (free && !CLOSED.test(String(free).trim())) return { text: timeRange(free), closed: false };
  return { text: String(row.note || row.display || free || 'Closed').trim(), closed: true };
};

// Groups the week for display: `[{ days, daysLong, time, closed }]`, Monday to
// Sunday, adjacent days with identical hours merged ("Mon–Thu",
// "Fri & Sat", "Daily", "Mon"). A day no row lists is closed. A row whose
// `day` is not a day ("Happy hour") is not placed in the week: it follows the
// groups as its own entry, as written, with a warning, and since such a row may
// be covering days no other row lists, the days nothing lists are then left
// out rather than shown closed. [] when the week has no open day at all
// (templates then print the raw schedule).
const hourGroups = (schedule) => {
  const week = Array.from({ length: 7 }, () => null);
  const loose = [];
  let placed = 0;
  for (const row of schedule) {
    if (!row || typeof row !== 'object') continue;
    const days = parseDays(row.day);
    const hours = rowHours(row);
    if (!days) {
      console.warn(`[hours] could not read the day "${row.day}", shown ungrouped`);
      const said = [row.lunch, row.dinner, row.time, row.hours, row.note, row.display].some(Boolean);
      if (row.day) loose.push({ days: String(row.day).trim(), daysLong: String(row.day).trim(), time: said ? hours.text : '', closed: said && hours.closed });
      continue;
    }
    placed += 1;
    // Two rows can cover one day (a "Daily" lunch row and a "Fri & Sat"
    // dinner row): their open hours join, in row order, as one row's lunch
    // and dinner do. A closed row never hides another row's open hours.
    days.forEach((d) => {
      const had = week[d];
      if (!had || had.closed) week[d] = hours;
      else if (!hours.closed && had.text !== hours.text) week[d] = { text: `${had.text}, ${hours.text}`, closed: false };
    });
  }
  const groups = [];
  if (placed) {
    // A day no row lists is closed, unless a row we could not read may cover it.
    const at = (i) => week[i] || (loose.length ? null : { text: 'Closed', closed: true });
    for (let first = 0; first < 7;) {
      if (!at(first)) { first += 1; continue; }
      let last = first;
      while (last + 1 < 7 && at(last + 1) && at(last + 1).text === at(first).text) last += 1;
      groups.push({
        days: spanLabel(first, last, SHORT_DAY),
        daysLong: spanLabel(first, last, (i) => WEEKDAYS[i]),
        time: at(first).text,
        closed: at(first).closed,
      });
      first = last + 1;
    }
  }
  return groups.every((g) => g.closed) && !loose.length ? [] : groups.concat(loose);
};

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
// A window that closes past midnight ("01:00" after a "22:00" open) closes
// latest, so it counts from the day it opened.
const closeMinutes = (w) => toMinutes(w.closes) + (w.closes <= w.opens ? 24 * 60 : 0);

// Normalizes every hours shape seen across the fleet into
// `{ schedule, windows, opens, closes }`:
//   - the current shape: `{ schedule: [{day, lunch, dinner}, ...] }`, windows
//     derived by flattenHours (this is what the template's own client.js
//     ships, and what a fresh build produces byte-for-byte as before).
//   - Gen1/2's `{ opens, closes, schedule }`, where `schedule` is prose the
//     flattener can't always parse (an en-dash range, "Closed") — when no
//     window could be derived from the rows, its own typed `opens`/`closes`
//     on `openDays` (all seven when unset) become the one window, the entry
//     its old base.njk emitted.
//   - mazzaros' `{ opens: '', closes: '', schedule: [{day, note}] }` — rows
//     with neither `lunch` nor `dinner` simply contribute no window, and the
//     typed (here, deliberately blank) `opens`/`closes` survive as-is.
//   - no `hours` key at all (the oldest client.js files) — everything
//     defaults to empty rather than throwing.
// `groups` is the schedule as a guest reads it ([{ days, daysLong, time,
// closed }], "Mon–Thu" / "Fri & Sat" / "Daily"); a typed `hours.groups` wins.
// Any other key a client keeps under `hours` (mazzaros' `happyHour`, which
// its visit.njk renders) passes through untouched.
const normalizeHours = (rawHours) => {
  const schedule = Array.isArray(rawHours && rawHours.schedule) ? rawHours.schedule : [];
  const typed = rawHours && rawHours.opens && rawHours.closes
    ? [{ days: Array.isArray(rawHours.openDays) ? rawHours.openDays : WEEKDAYS, opens: rawHours.opens, closes: rawHours.closes }]
    : [];
  const derived = flattenHours(schedule);
  const windows = Array.isArray(rawHours && rawHours.windows) ? rawHours.windows : derived.length ? derived : typed;
  const earliestOpen = windows.reduce((best, w) => (!best || w.opens < best.opens ? w : best), null);
  const latestClose = windows.reduce((best, w) => (!best || closeMinutes(w) > closeMinutes(best) ? w : best), null);
  return {
    ...(rawHours || {}),
    schedule,
    windows,
    // Display rows, derived from `schedule` unless the client typed its own.
    groups: Array.isArray(rawHours && rawHours.groups) ? rawHours.groups : hourGroups(schedule),
    opens: earliestOpen ? earliestOpen.opens : (rawHours && rawHours.opens) || '',
    closes: latestClose ? latestClose.closes : (rawHours && rawHours.closes) || '',
  };
};


// Dated closures ("closed Thanksgiving") for the hours band, the booking copy
// and schema.org's specialOpeningHoursSpecification. The client writes groups
// of consecutive closed days:
//   closures: [{ from: '2026-11-26', label: 'Thanksgiving' },
//              { from: '2026-12-24', to: '2026-12-25', label: 'Christmas Eve & Day' }]
// (`to` omitted = one day). Only groups that have not ended yet, by the
// restaurant's own clock, survive; a malformed entry is dropped with a
// warning. The filter runs at BUILD time, so a page already deployed keeps a
// past closure until the next deploy; the schema carries validThrough, which
// search engines honour on their own.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const parseIsoDate = (iso) => {
  const m = ISO_DATE.exec(String(iso));
  if (!m) return null;
  const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return date.toISOString().slice(0, 10) === iso ? date : null;
};
const todayIn = (timezone) => {
  try {
    return new Date().toLocaleDateString('en-CA', { timeZone: timezone || 'UTC' });
  } catch (e) {
    return new Date().toISOString().slice(0, 10);
  }
};
const closuresOf = (rawClosures, timezone) => {
  const today = todayIn(timezone);
  return (Array.isArray(rawClosures) ? rawClosures : [])
    .map((c) => {
      const from = parseIsoDate(c && c.from);
      const to = parseIsoDate((c && c.to) || (c && c.from));
      if (!from || !to || to < from) {
        console.warn(`[hours] closure ${JSON.stringify(c)} needs ISO from/to dates in order, skipped`);
        return null;
      }
      const fromIso = from.toISOString().slice(0, 10);
      const toIso = to.toISOString().slice(0, 10);
      const dayOf = (d) => `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
      const same = fromIso === toIso;
      const sameMonth = from.getUTCMonth() === to.getUTCMonth();
      const dates = same
        ? dayOf(from)
        : `${dayOf(from)}–${sameMonth ? to.getUTCDate() : dayOf(to)}`;
      const weekdays = same
        ? DAYS[from.getUTCDay()]
        : `${DAYS[from.getUTCDay()]}–${DAYS[to.getUTCDay()]}`;
      return {
        label: (c && c.label) || '',
        validFrom: fromIso,
        validThrough: toIso,
        dates, // "Nov 26", "Dec 24–25", "Dec 31–Jan 1"
        when: `${weekdays}, ${dates}`, // "Thu, Nov 26", "Thu–Fri, Dec 24–25"
      };
    })
    .filter((c) => c && c.validThrough >= today)
    .sort((a, b) => (a.validFrom < b.validFrom ? -1 : 1));
};

// Same rule as 88's Restaurant.derive_website_domain: host, lowercased, no
// www. Only computed when the subdomain is on, so a client with no domain
// yet still builds. Switching it on without a domain fails the build, as the
// inline version did, rather than shipping "null/" as every menu link.
const deriveMenuHost = (domain, menuSubdomain) => {
  if (!menuSubdomain) return null;
  if (!domain) throw new Error('client.js: menuSubdomain is true but domain is empty; set domain first');
  return `https://menu.${new URL(domain).hostname.toLowerCase().replace(/^www\./, '')}`;
};

// Exported for client.js data (nav, menu cards, the contact promo card) to
// build its own menu hrefs: `menuLink('catering', 2690)`. `slug` is the
// schedule's slug on the menu subdomain and `scheduleId` its number for the
// ordering iframe's #menu-<id> deep link; pass both so the link survives
// flipping `menuSubdomain` later. No arguments = the menus root: the general
// "Menu" link, which on the subdomain opens whichever schedule the admin lists
// first. A card or link for one menu names it instead.
const menuLinks = ({ domain, menuSubdomain }) => {
  const menuHost = deriveMenuHost(domain, menuSubdomain);
  const menuLink = (slug, scheduleId) => {
    if (menuSubdomain) return `${menuHost}/${slug || ''}`;
    return scheduleId ? `/menus/#menu-${scheduleId}` : '/menus/';
  };
  return { menuHost, menuLink };
};

// The GA4 id a client renders. Older sites named it gaMeasurementId or
// googleAnalyticsId and rendered it from their own components/google_analytics.njk.
const ga4Of = (raw) => (raw.analytics && raw.analytics.ga4) || raw.gaMeasurementId || raw.googleAnalyticsId || '';

// The mark core/schema.njk names as the business logo. Search shows it on a
// light ground, so a client whose `src` is cut light-on-dark for the header
// sets `logo.schema` to its dark-on-light original. An older site named the
// key `schemaSrc`. Unset, it is `src`.
const logoOf = (logo) =>
  logo && typeof logo === 'object' ? { ...logo, schema: logo.schema || logo.schemaSrc || logo.src } : logo;

// schema.org `areaServed`, one shape for core/schema.njk. A string is a city
// (the documented form); `{ type, name }` names its own schema.org type, so a
// truck that works two states says State rather than City. An entry without
// a name is dropped, and a lone entry needs no array around it.
const areasOf = (areas) =>
  [].concat(areas || [])
    .map((a) => (typeof a === 'string' ? { name: a } : a || {}))
    .map((a) => ({ type: a.type || 'City', name: a.name }))
    .filter((a) => a.name);

// The address as one line, from the parts the client has: "12 Main St,
// Hoboken, NJ 07030", or "New York, NY" for a business with no street (a
// truck). '' with no address at all. The FAQ and llms.txt print it.
const addressLineOf = (a) => {
  a = a || {};
  return [a.street, a.city, [a.state, a.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');
};

// servesCuisine, menu and hasMenu are FoodEstablishment properties, and
// Restaurant is only one of its subtypes: a truck, a cafe or a bakery serves
// food too. core/schema.njk emits them only when this is true.
const FOOD_TYPES = ['FoodEstablishment', 'Restaurant', 'FastFoodRestaurant', 'CafeOrCoffeeShop', 'Bakery', 'BarOrPub', 'Brewery', 'Winery', 'Distillery', 'IceCreamShop'];

// client.nav, with every dropdown settled before a template reads it. An item may carry
// `children` (`{ label, href, note? }`, shown as a dropdown under the label); an item
// WITHOUT `href` is a pure toggle. `children: 'siteMenus'` is the feed-driven Menus
// dropdown: it becomes one child per menu the site can link to (lib/site-menu.js
// navMenuChildren) and drops back to a plain link when there is no feed or only one
// menu. Whatever is left in `children` is a non-empty array of items with a label and
// an href, so no template has to guard the shape; an item that ends up with neither an
// href nor children is dropped (there is nothing to show or click).
const navOf = (nav, ctx) => {
  if (!Array.isArray(nav)) return nav;
  let siteMenus; // computed once, only if some item asks for it
  return nav.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    let { children, ...rest } = item;
    if (children === 'siteMenus') {
      if (siteMenus === undefined) {
        siteMenus = [];
        try {
          // Lazy and guarded: an old site's lib/ may not hold site-menu.js yet (migration 010
          // installs this file alone), and a nav item must never fail the build.
          const sm = require('./site-menu.js');
          if (typeof sm.navMenuChildren === 'function') siteMenus = sm.navMenuChildren({ ...ctx, feed: sm.cachedFeed() });
        } catch (e) {
          siteMenus = [];
        }
      }
      children = siteMenus;
    }
    children = Array.isArray(children) ? children.filter((c) => c && c.label && c.href) : [];
    if (!rest.href && !children.length) return [];
    return [children.length ? { ...rest, children } : rest];
  });
};

// `client.heroVideo`: { src, srcMobile, poster } or null. An entry without a src is no film.
const heroVideoOf = (video) =>
  video && typeof video === 'object' && video.src
    ? { src: video.src, srcMobile: video.srcMobile || '', poster: video.poster || '' }
    : null;

// ---------------------------------------------------------------------------
// About, footer and gallery derivations (components/about*.njk, footer.njk,
// gallery.njk). Pure functions, exported for scripts/test/*.test.mjs.
// ---------------------------------------------------------------------------

const ABOUT_LAYOUTS = ['image-right', 'image-left', 'collage'];

// `client.about.layout` ('image-right' | 'image-left' | 'collage') and `about.images`
// (2-3 { src, alt, width, height, focus } for the collage). A collage with fewer than
// two usable images falls back to image-right, so the template never draws a lone
// "collage" or an empty box.
const aboutOf = (raw) => {
  const about = raw || {};
  const images = (Array.isArray(about.images) ? about.images : []).filter((i) => i && i.src).slice(0, 3);
  let layout = ABOUT_LAYOUTS.includes(about.layout) ? about.layout : 'image-right';
  if (layout === 'collage' && images.length < 2) layout = 'image-right';
  return { imageWidth: 960, imageHeight: 1200, ...about, layout, images };
};

// A footer link list: `client.nav` flattened (an item with no href of its own is
// replaced by its children, the footer has no dropdowns) plus `footer.extraLinks`,
// anchors prefixed with "/" so they resolve from any page. `footer.groups`
// ([{ title, links: [{ label, href }] }]) wins when it holds anything; otherwise a
// list longer than six splits into two balanced columns.
const FOOTER_SPLIT_AT = 6;
const footerHref = (href) => (typeof href === 'string' && href.charAt(0) === '#' ? `/${href}` : href);
const footerOf = (raw, nav) => {
  const footer = raw || {};
  const flat = [];
  (Array.isArray(nav) ? nav : []).forEach((item) => {
    if (!item) return;
    if (item.href) flat.push(item);
    else (item.children || []).forEach((c) => flat.push(c));
  });
  const links = flat
    .concat(Array.isArray(footer.extraLinks) ? footer.extraLinks : [])
    .filter((l) => l && l.label && l.href)
    .map((l) => ({ label: l.label, href: footerHref(l.href) }));
  const groups = (Array.isArray(footer.groups) ? footer.groups : [])
    .map((g) => ({
      title: (g && g.title) || '',
      links: ((g && g.links) || []).filter((l) => l && l.label && l.href).map((l) => ({ label: l.label, href: footerHref(l.href) })),
    }))
    .filter((g) => g.links.length);
  const half = Math.ceil(links.length / 2);
  const linkColumns = links.length > FOOTER_SPLIT_AT ? [links.slice(0, half), links.slice(half)] : [links];
  return { ...footer, groups, links, linkColumns };
};

// Gallery order and spans -------------------------------------------------
// The gallery page (components/gallery.njk) draws `client.galleryTiles`, never
// `client.galleryImages` itself: other things read that list by position (the
// wall's fallback, the schema image, the carousel, the masonry), so it must not move.
//
// Order: `galleryImages[].kind` (food | room | drink | people | exterior | detail)
// and, unless `gallery.interleave` is false, a reorder so no two neighbours share a
// kind where the mix allows it. The first photo stays first. With no `kind` on any
// photo the order is the curated one.
//
// Spans: the asymmetric layout is a dense CSS grid whose cell spans follow each
// photo's shape (portrait: tall, wide landscape: wide, a feature 2x2 every seventh).
// Dense auto-placement leaves holes when the spans do not tile, so the spans are
// packed here, once per column count, by simulating the browser's placement and
// searching the last tiles for an assignment that closes the grid with no hole.
const GALLERY_COLS = [2, 3, 4]; // columns at base, 640px and 1024px (styles.scss .agrid)
const GALLERY_TAIL_OPTIONS = 6; // search depth for the closing tiles
const GALLERY_NODE_CAP = 60000;

const interleaveGallery = (images) => {
  if (images.length < 3 || !images.some((i) => i && i.kind)) return images.slice();
  const groups = new Map();
  images.slice(1).forEach((img, n) => {
    const key = img.kind || `_${n}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(img);
  });
  const out = [images[0]];
  let last = images[0].kind || '';
  for (let left = images.length - 1; left > 0; left -= 1) {
    let pick = null;
    for (const [key, list] of groups) {
      if (!list.length || key === last) continue;
      if (!pick || list.length > groups.get(pick).length) pick = key;
    }
    if (pick === null) pick = [...groups.keys()].find((k) => groups.get(k).length); // only the same kind is left
    const img = groups.get(pick).shift();
    out.push(img);
    last = img.kind || '';
  }
  return out;
};

const preferredSpan = (img, index, cols) => {
  const ratio = img && img.width && img.height ? img.width / img.height : 4 / 3;
  if (index % 7 === 0 && ratio >= 1) return { c: Math.min(2, cols), r: 2 };
  if (ratio < 0.85) return { c: 1, r: 2 };
  if (ratio > 1.6) return { c: Math.min(2, cols), r: 1 };
  return { c: 1, r: 1 };
};

// First-fit placement from the top-left, as `grid-auto-flow: dense` does.
const placeSpan = (cells, cols, { c, r }) => {
  for (let row = 0; ; row += 1) {
    for (let col = 0; col + c <= cols; col += 1) {
      let free = true;
      for (let y = row; y < row + r && free; y += 1) for (let x = col; x < col + c; x += 1) if (cells[y] && cells[y][x]) { free = false; break; }
      if (!free) continue;
      for (let y = row; y < row + r; y += 1) {
        cells[y] = cells[y] || new Array(cols).fill(false);
        for (let x = col; x < col + c; x += 1) cells[y][x] = true;
      }
      return;
    }
  }
};
const holesIn = (cells, cols) => {
  let holes = 0;
  cells.forEach((row) => { for (let x = 0; x < cols; x += 1) if (!row || !row[x]) holes += 1; });
  return holes;
};
const copyCells = (cells) => cells.map((row) => (row ? row.slice() : row));

const packGallery = (images, cols) => {
  const n = images.length;
  const spans = images.map((img, i) => preferredSpan(img, i, cols));
  const holesFor = (list) => { const cells = []; list.forEach((s) => placeSpan(cells, cols, s)); return holesIn(cells, cols); };
  if (!n || holesFor(spans) === 0) return spans;
  const tail = Math.min(n, GALLERY_TAIL_OPTIONS);
  const head = spans.slice(0, n - tail);
  const base = [];
  head.forEach((s) => placeSpan(base, cols, s));
  const options = (pref) => {
    const all = [pref, { c: 1, r: 1 }, { c: Math.min(2, cols), r: 1 }, { c: 1, r: 2 }, { c: Math.min(2, cols), r: 2 }, { c: cols, r: 1 }];
    const seen = new Set();
    return all.filter((o) => { const k = `${o.c}x${o.r}`; if (seen.has(k)) return false; seen.add(k); return true; });
  };
  let nodes = 0;
  const search = (cells, k) => {
    if (k === tail) return holesIn(cells, cols) === 0 ? [] : null;
    for (const o of options(spans[n - tail + k])) {
      if (nodes++ > GALLERY_NODE_CAP) return null;
      const next = copyCells(cells);
      placeSpan(next, cols, o);
      const rest = search(next, k + 1);
      if (rest) return [o].concat(rest);
    }
    return null;
  };
  const found = search(base, 0);
  if (found) return head.concat(found);
  // Always closes: every tile one cell, the last row's tiles stretched to fill it.
  const plain = images.map(() => ({ c: 1, r: 1 }));
  const rem = n % cols;
  if (rem) {
    const share = Math.floor(cols / rem);
    let extra = cols - share * rem;
    for (let i = n - rem; i < n; i += 1) { plain[i].c = share + (extra > 0 ? 1 : 0); extra -= 1; }
  }
  return plain;
};

const galleryTilesOf = (raw) => {
  const images = (Array.isArray(raw.galleryImages) ? raw.galleryImages : []).filter((i) => i && (i.thumb || i.full));
  const ordered = raw.gallery && raw.gallery.interleave === false ? images.slice() : interleaveGallery(images);
  const bySet = GALLERY_COLS.map((cols) => packGallery(ordered, cols));
  return ordered.map((img, i) => ({
    ...img,
    // One custom property per column count; styles.scss .gtile picks the one for the width.
    gridStyle: GALLERY_COLS.map((cols, k) => `--g${cols}:auto/auto/span ${bySet[k][i].r}/span ${bySet[k][i].c}`).join(';'),
  }));
};

// The 88 platform URLs a client.js written for the old shape holds itself.
const ORDER_URL = /^https:\/\/(?:www\.)?88restaurants\.com\/[^/]*\/(online_orders\/new|reservations\/restaurants\/booking_details|online_orders\/frame)\/?$/;
const ORDER_KINDS = {
  'online_orders/new': 'order',
  'reservations/restaurants/booking_details': 'reserve',
  'online_orders/frame': 'menusFrame',
};

// Takes the client's raw data object (client.js's own module.exports before
// this wraps it) and returns the fully derived `client` the templates read.
const site = (raw) => {
  raw = raw || {};

  // EIGHTY_EIGHT_ORIGIN / EIGHTY_EIGHT_ID point a PREVIEW build at another 88
  // (the staging demo account, or a local one): every 88 URL below, the 88.js
  // tag and `npm run menu:refresh` follow. Link a staging demo by SLUG, never by
  // numeric id (site-menu.md). deploy.sh refuses both off preview, and
  // site-check flags a built page that names a non-production 88 without noindex.
  const override = Boolean(process.env.EIGHTY_EIGHT_ORIGIN || process.env.EIGHTY_EIGHT_ID);
  // Inline, not shared with lib/site-menu.js: the upgrade tool installs this file alone (010), before the
  // rest of lib/, so it must stay zero-dependency. lib/site-menu.js feedSource() applies the same rule.
  const platform = (process.env.EIGHTY_EIGHT_ORIGIN || 'https://88restaurants.com').replace(/\/+$/, '');
  const id = process.env.EIGHTY_EIGHT_ID || raw.id || '';
  const domain = raw.domain || '';
  const menuSubdomain = Boolean(raw.menuSubdomain);
  const { menuHost, menuLink } = menuLinks({ domain, menuSubdomain });
  const menuPages = Array.isArray(raw.menuPages) ? raw.menuPages : [];
  const menuPagesAbsolute =
    menuSubdomain && menuPages.length ? menuPages.map((m) => menuLink(m.slug, m.scheduleId)) : null;

  // Derived defaults, built from id/domain/menuSubdomain alone.
  const derivedUrls = {
    order: id ? `${platform}/${id}/online_orders/new` : '',
    reserve: id ? `${platform}/${id}/reservations/restaurants/booking_details` : '',
    menusFrame: id ? `${platform}/${id}/online_orders/frame` : '',
    menus: menuLink(),
    menusAbsolute: menuSubdomain ? `${menuHost}/` : `${domain}/menus/`,
    menuPagesAbsolute,
    embedScript: `${platform}/embed/88.js`,
  };
  // A client.js written for the old shape holds the 88 order/reserve/frame URLs
  // itself (`https://88restaurants.com/<id>/online_orders/new`). Those follow the
  // id: with an override they point at the override, and with no id at all there
  // is nothing to link to, so they are dropped (an Order CTA needs an id). An
  // off-platform link (Toast) is none of this and stays as set.
  const retarget = (href) => {
    const m = typeof href === 'string' && ORDER_URL.exec(href);
    if (!m) return href;
    if (!id) return '';
    return override ? derivedUrls[ORDER_KINDS[m[1]]] : href;
  };
  const clientUrls = Object.fromEntries(Object.entries(raw.urls || {}).map(([k, v]) => [k, retarget(v)]));
  const urls = {
    ...derivedUrls,
    ...clientUrls, // client-set values win (an off-platform order/reserve link)
    // Template-owned regardless of what an old client.js says: these follow
    // the current menu-linking scheme, not a value frozen at bootstrap time.
    menus: derivedUrls.menus,
    menusAbsolute: derivedUrls.menusAbsolute,
    menuPagesAbsolute: derivedUrls.menuPagesAbsolute,
    embedScript: derivedUrls.embedScript,
  };

  const forms = {
    contact: '',
    newsletter: '',
    partyInquiry: '',
    employment: '',
    // The catering request form's 88 slug (default `catering-request`). Set, it turns the
    // catering band's button into one that opens the form in a dialog (form-dialog.njk).
    catering: '',
    ...(raw.forms || {}),
  };

  // A booking CTA points at the 88 booking page. Drop it only for a business
  // that says it takes NO bookings (acceptsReservations: false), the same
  // switch as the band in index.njk. Unset keeps it. Other CTAs stay.
  const retargeted = Array.isArray(raw.ctas)
    ? raw.ctas.flatMap((c) => {
        if (!c || !c.href) return [c];
        const href = retarget(c.href);
        return href === '' ? [] : [href === c.href ? c : { ...c, href }];
      })
    : raw.ctas;
  const ctas = Array.isArray(retargeted)
    ? retargeted.filter((c) => raw.acceptsReservations !== false || !c || !urls.reserve || c.href !== urls.reserve)
    : retargeted;

  // callButtons: false (owner 2026-12-04): Call is never a main button. A CTA whose
  // href is a tel: link is dropped from the hero/nav/footer button rows, and the
  // components show the phone as a text link instead. Unset keeps the old behavior.
  const ctasNoCall = raw.callButtons === false && Array.isArray(ctas)
    ? ctas.filter((c) => !(c && typeof c.href === 'string' && /^tel:/i.test(c.href.trim())))
    : ctas;

  const heroVideo = heroVideoOf(raw.heroVideo);
  const nav = raw.nav === undefined ? undefined : navOf(raw.nav, { menuLink, menuSubdomain, menuPages, domain });

  return {
    ...raw,
    ...(ctasNoCall === undefined ? {} : { ctas: ctasNoCall }),
    phoneHref: telHref(raw.phone),
    ...(nav === undefined ? {} : { nav }),
    id,
    domain,
    menuSubdomain,
    menuHost,
    menuPages,
    urls,
    forms,
    questionsTab: raw.questionsTab === undefined ? null : raw.questionsTab,
    seo: raw.seo || {},
    // Search-keyword hooks for the homepage FAQ (src/_data/faq.js).
    neighborhood: raw.neighborhood || '',
    // Whether the PUBLIC site may mention ordering online (FAQ, menus frame
    // title, SEO and llms.txt copy). Unset it follows the 88 id, as every
    // site did before this key; a site whose live pages never mention
    // ordering (room-service-only, in-house) sets it false.
    onlineOrdering: raw.onlineOrdering === undefined ? Boolean(id) : Boolean(raw.onlineOrdering),
    faq: { ...(raw.faq || {}), extra: (raw.faq && raw.faq.extra) || [] },
    // Plain-text lines for llms.txt's "More" section: facts an AI should know
    // that no other section carries (room service, a hotel's name). Markdown
    // links are fine. [] omits the section.
    llms: { ...(raw.llms || {}), notes: (raw.llms && raw.llms.notes) || [] },
    // Hero slideshow: ms each slide stays up (`data-hero-delay` on the hero).
    heroDelay: Number(raw.heroDelay) > 0 ? Number(raw.heroDelay) : 5000,
    // The small play/pause toggle at the left of a centred hero with more than
    // one photo (components/hero.njk, assets/js/hero.js). false removes it.
    heroPause: raw.heroPause !== false,
    // The hero's intro film, played over the slideshow before the photos
    // (components/hero.njk, assets/js/hero-film.js). null = no film.
    heroVideo,
    // Where the hero copy sits: 'bottom-left' (the default under a film, so the film
    // shows) or 'center' (the default without one).
    heroText: ['center', 'bottom-left'].includes(raw.heroText) ? raw.heroText : heroVideo ? 'bottom-left' : 'center',
    // The homepage photo wall's curated tiles; [] = the first galleryImages.
    homeWall: raw.homeWall || [],
    // The About portrait's intrinsic size, so the browser reserves its box; `layout`
    // ('image-right' | 'image-left' | 'collage') and the collage's `images`.
    about: aboutOf(raw.about),
    // Footer link list and groups, settled (see footerOf).
    footer: footerOf(raw.footer, nav),
    // The gallery page's photos in display order, each with its per-width grid spans.
    galleryTiles: galleryTilesOf(raw),
    // Row labels the contact and visit cards print; a client overrides any.
    contact: {
      ...(raw.contact || {}),
      labels: { address: 'Address', phone: 'Phone', email: 'Email', hours: 'Hours', directions: 'Directions', ...((raw.contact && raw.contact.labels) || {}) },
    },
    ogImage: raw.ogImage || '',
    ogImageAlt: raw.ogImageAlt || '',
    analytics: { ...(raw.analytics || {}), ga4: ga4Of(raw) },
    logo: logoOf(raw.logo),
    addressLine: addressLineOf(raw.address),
    areaServed: areasOf(raw.areaServed),
    servesFood: FOOD_TYPES.includes(raw.businessType),
    hours: { ...normalizeHours(raw.hours), closures: closuresOf(raw.hours && raw.hours.closures, raw.timezone) },
  };
};

// A tel: href with a normalized number: "(719) 836-4468" -> "tel:+17198364468".
// 10 digits are US/Canada; 11 starting with 1 likewise; a leading + is kept.
// "x123" / "ext 123" becomes ";ext=123". '' when there is no usable number.
function telHref(phone) {
  const raw = String(phone || '').trim();
  if (!raw) return '';
  const m = raw.match(/^(.*?)(?:\s*(?:x|ext\.?)\s*(\d+))?$/i);
  const body = m[1];
  const digits = body.replace(/\D/g, '');
  if (!digits) return '';
  let num;
  if (body.trim().startsWith('+')) num = '+' + digits;
  else if (digits.length === 10) num = '+1' + digits;
  else if (digits.length === 11 && digits[0] === '1') num = '+' + digits;
  else num = digits;
  return 'tel:' + num + (m[2] ? ';ext=' + m[2] : '');
}

module.exports = site;
module.exports.telHref = telHref;
module.exports.menuLinks = menuLinks;
module.exports.ga4Of = ga4Of;
module.exports.packGallery = packGallery;
module.exports.interleaveGallery = interleaveGallery;
module.exports.aboutOf = aboutOf;
module.exports.footerOf = footerOf;
