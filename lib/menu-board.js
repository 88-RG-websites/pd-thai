// The settings behind the configurable /menus/ board (site/menu-board/*.njk, site-menu.md
// "Designing the board"). A site opts in with a `menuBoard` block in client.js; with none,
// resolveBoard returns null and menu-board.njk draws the stock board, byte for byte.
//
// This file turns the block into what the partials read: every setting defaulted and
// checked, the groups matched to 88's section names, and, for each drawn section, which
// group it sits in and whether it opens that group (so the partials hold no logic).
// Pure: no I/O, so scripts/test/menu-board.test.mjs can drive it.

const MASTHEADS = ['photo', 'split', 'plain', 'custom'];
const ROW_STYLES = ['leader', 'column', 'inline', 'under'];
const GROUNDS = ['alternate', 'single', 'dark'];
const COLUMNS = [1, 2, 'cards'];
const PHOTO_STYLES = ['strips', 'header', 'none'];

const pick = (value, allowed, fallback, name, warn) => {
  if (value === undefined || value === null) return fallback;
  if (allowed.includes(value)) return value;
  warn(`menuBoard.${name} "${value}" is not one of ${allowed.join(', ')}; using "${fallback}"`);
  return fallback;
};

const slug = (text) =>
  String(text)
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

// A photo may be `{ n: 3 }` (the gallery photo g3, drawn from galleryDims) or `{ src, srcset?, width?, height? }`.
function photo(raw, galleryDims, warn, where) {
  if (!raw || typeof raw !== 'object') return null;
  const alt = raw.alt === undefined ? '' : String(raw.alt);
  if (raw.src) {
    return { src: raw.src, srcset: raw.srcset || '', width: raw.width || 1200, height: raw.height || 800, alt, cap: raw.cap || '' };
  }
  const dims = galleryDims && galleryDims[`g${raw.n}`];
  if (!dims || !dims.tile) {
    warn(`${where}: gallery photo g${raw.n} is not in galleryDims.json; dropped`);
    return null;
  }
  const src = `/assets/images/gallery/${dims.tile}`;
  const full = /-r\.webp$/.test(dims.tile) ? `/assets/images/gallery/g${raw.n}.webp` : '';
  const [width, height] = dims.thumb || [800, 600];
  return { src, srcset: full ? `${src} 800w, ${full} ${dims.full ? dims.full[0] : 1440}w` : '', width, height, alt, cap: raw.cap || '' };
}

function resolveBoard(settings, menu, { galleryDims = {}, warn = () => {} } = {}) {
  if (!settings || typeof settings !== 'object' || !menu) return null;

  const masthead = pick(settings.masthead, MASTHEADS, 'plain', 'masthead', warn);
  const rowStyle = pick(settings.rowStyle, ROW_STYLES, 'leader', 'rowStyle', warn);
  const ground = pick(settings.ground, GROUNDS, 'alternate', 'ground', warn);
  const columns = pick(settings.columns, COLUMNS, 2, 'columns', warn);
  const photoStyle = pick(settings.photoStyle, PHOTO_STYLES, 'strips', 'photoStyle', warn);

  const drawn = menu.schedules.flatMap((schedule) => schedule.sections);
  const titles = new Set(drawn.map((s) => s.title));

  const rawGroups = Array.isArray(settings.groups) ? settings.groups : [];
  const usedIds = new Set();
  const byTitle = {};
  const groups = rawGroups
    .map((g, index) => {
      const sections = Array.isArray(g.sections) ? g.sections : [];
      let id = g.id || slug(g.title || `group-${index + 1}`);
      while (usedIds.has(id)) id += '-2';
      usedIds.add(id);
      const group = {
        id,
        title: g.title || '',
        kicker: g.kicker || '',
        label: g.label || '',
        note: g.note || '',
        sections,
        photos: (g.photos || []).map((p) => photo(p, galleryDims, warn, `menuBoard group "${g.title}"`)).filter(Boolean),
        explicitDark: typeof g.dark === 'boolean' ? g.dark : null,
      };
      sections.forEach((name) => {
        if (!titles.has(name)) warn(`menuBoard group "${g.title}": section "${name}" matches no section in the feed`);
        else if (byTitle[name]) warn(`menuBoard: section "${name}" is in two groups; "${byTitle[name].title}" wins`);
        else byTitle[name] = group;
      });
      return group;
    });

  // A section the config does not name joins the group of the section drawn before it (a section
  // added in 88 since lands with its neighbours); one with no group before it is drawn ungrouped.
  const place = {};
  const usedGroups = [];
  for (const schedule of menu.schedules) {
    let prev = null;
    for (const section of schedule.sections) {
      const group = byTitle[section.title] || prev;
      if (!byTitle[section.title] && groups.length) warn(`section "${section.title}" is in no menuBoard group${prev ? `; drawn in "${prev.title}"` : ''}`);
      place[section.id] = { group: group ? group.id : null, first: Boolean(group && group !== prev) };
      if (group && !usedGroups.includes(group)) usedGroups.push(group);
      prev = group;
    }
  }
  // A group none of whose sections are drawn leaves no band and no button.
  const live = groups.filter((g) => usedGroups.includes(g));
  live.forEach((g, i) => {
    g.dark = g.explicitDark !== null ? g.explicitDark : ground === 'dark' ? true : ground === 'alternate' ? i % 2 === 1 : false;
  });

  const grouped = live.length > 0;
  const jump = grouped
    ? live.map((g) => ({ id: g.id, title: g.title, kicker: g.kicker }))
    : drawn.map((s) => ({ id: s.id, title: s.title, kicker: '' }));

  const end = settings.endBand === false ? null : settings.endBand || {};
  return {
    masthead,
    mastheadPhoto: photo(settings.mastheadPhoto, galleryDims, warn, 'menuBoard.mastheadPhoto'),
    eyebrow: settings.eyebrow || '',
    rowStyle,
    ground,
    columns,
    photoStyle,
    grouped,
    groups: live,
    groupById: Object.fromEntries(live.map((g) => [g.id, g])),
    place,
    jump,
    endBand: end && {
      title: end.title || 'Order ahead, skip the wait',
      text: end.text === undefined ? '' : end.text,
      call: end.call !== false,
      hours: end.hours !== false,
    },
  };
}

module.exports = { resolveBoard, MASTHEADS, ROW_STYLES, GROUNDS, COLUMNS, PHOTO_STYLES };
