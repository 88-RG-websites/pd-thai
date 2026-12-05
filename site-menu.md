# The site's own menu, from 88's menu feed

A site that commits a `menu-cache.json` draws `/menus/` itself, in its own
design, from 88's site menu feed. Without one, `/menus/` is unchanged (the 88
iframe, or the menu cards when `client.id` is empty). A prospect demo uses
this to show a live 88 menu and test ordering from a staging account.

## Who owns what

88 owns the facts: section and dish names, prices, descriptions, order, photos.
The site owns the look and what exists only on the site:
`src/_data/menuOverlay.js` (intro, notes under the menu, badges, site photos,
section anchors; every key optional). `lib/site-menu.js` turns the feed into
the shape `src/_includes/site/menu-board.njk` draws. Restyle the board in the
site's own copy; the `data-88-*` marks must stay. Both `menuOverlay.js` and
`menu-board.njk` are seeded in `template.json` (copied when missing, then the
site's); `menu.js`, `lib/site-menu.js` and the scripts are template-owned.

## The feed

`GET /restaurants/<id-or-slug>/api/menu`, `schema_version` 1. `menu.js` (the
build) never touches the network: it reads `menu-cache.json`, or the file in
`MENU_FEED_FILE` for a one-off build. A feed for another domain, another
schema, or with no items is refused, so a site never publishes a blank menu.

```bash
npm run menu:refresh                                  # feed -> menu-cache.json, photos -> .menu-images/
npm run build
npm run menu:parity -- menu-cache.json dist/menus/index.html
```

`menu:parity` proves the page draws the feed (names, prices, descriptions,
photos, order) and fails on anything the board does not draw yet (modifiers,
diet flags, specials, uploaded menu files). Commit `menu-cache.json`;
`.menu-images/` stays untracked and `.eleventy.js` copies the photos a page
uses to `/menu-photos/`.

In the browser, 88.js reads the same feed and patches the built page through
its `data-88-*` marks. The page state is `live`, or `snapshot:<reason>` when
the feed cannot be used; the page then stays as built.

## Designing the board (the menu page floor)

The stock `menu-board.njk` is a working list, not a finished page. One owner
called it "very blank" (Counter Culture, 2026-12-03). Since then the template
draws a designed board from settings: a new site sets a `menuBoard` block in
`client.js` and `/menus/` meets the floor below on the first build. The
reference is counter-culture, whose picks are in the example under "The
menuBoard settings".

**The floor (every own-menu site):**
1. **A masthead with the restaurant's identity**, not a bare h1. Use a photo
   or a device taken from their own menu or room, plus the intro and the
   Order button (the phone, if shown, is a text link, never a Call button). Allow at most one load motion, static under
   reduced motion.
2. **Their own grouping.** Group 88's sections the way the printed menu does
   (day-parts, courses, sides of a record, bar and kitchen). Put a sticky jump
   bar of the 4–6 groups on top, not one pill per section.
3. **Bands that separate the groups.** Each group is a full-width band with
   its own header. Alternate the grounds or mark each group header clearly,
   so a 15-section menu reads as 4–6 chapters.
4. **Dish rows that read like a printed menu.** Name and price sit on one
   line (dotted leader, price column or inline). The description goes under
   it at a narrower measure. Short lists go in two columns from md, using CSS
   columns with `break-inside: avoid`, never grid rows.
5. **Photos that break up the text.** Use a strip or a feature photo between
   groups, from the site's own graded photos. Caption a dish only when the
   photo is matched to a menu item.
6. **An end band:** Order, hours, and the phone as a text link (`endBand.call`; never a Call button).
7. **Menu facts live in 88.** Add-on prices, choices ("choice of protein",
   dressings, cheeses) and "served with" lines are 88 section notes, not
   overlay `notes`. 88.js then updates them live, and the Smart Menu shows
   them too. The overlay keeps only the intro, allergy and legal lines, and
   photos. Read the printed menu for these: Toast and typed feeds drop them.

## The menuBoard settings

`client.menuBoard` in `client.js` (a commented example sits in the starter).
With no block the stock board is drawn exactly as before; with one,
`menu-board.njk` includes `site/menu-board/board.njk` and `lib/menu-board.js`
resolves the settings (every value defaulted and checked, `[menu]` warnings
for a bad one). The board's CSS is `lib/menu-board.css` (classes prefixed `mnb-`, so they cannot meet a site's own `.mb-*` rules), added by
`tailwind.config.js` only when `client.js` has a `menuBoard` line, so a site
on the stock board carries none of it.

| Setting | Values | Default |
| --- | --- | --- |
| `masthead` | `photo` (full-bleed photo under the text), `split` (text beside the photo), `plain` (text band with a rule), `custom` (the site's own `src/_includes/site/menu-masthead.njk`) | `plain` |
| `mastheadPhoto` | `{ n: 3, alt }` (gallery photo g3 via `galleryDims.json`) or `{ src, srcset, width, height, alt }` | none |
| `eyebrow` | line above the h1 | `client.menus.eyebrow` |
| `groups` | 4-6 of `{ title, kicker?, note?, label?, id?, dark?, sections: ['88 section name', ...], photos?: [{ n or src, alt, cap? }] }`; none = one list, a button per section | none |
| `rowStyle` | `leader` (dotted), `column` (price column, hairlines), `inline` (price after the name), `under` | `leader` |
| `ground` | `alternate` (light/dark per group), `single` (one ground, rules between groups), `dark`; a group's own `dark: true/false` wins | `alternate` |
| `photoStyle` | `strips` (a strip before each group that has `photos`), `header` (the group's first photo behind its header), `none` | `strips` |
| `columns` | `1` (one wide measure), `2` (from md, CSS columns), `'cards'` (grid, for dish photos) | `2` |
| `endBand` | `{ title, text, call, hours }` or `false` | on |

Behaviour to know: a section the config does not list joins the group of the
section before it (with a `[menu]` warning), and a listed name 88 does not
have prints a warning. `photos` is a strip drawn before its group, one photo
wide on a phone. The jump bar lists groups, or sections when there are none.
The masthead has no load motion. A site-owned masthead belongs in
`menu-masthead.njk` with its CSS in the site's `styles.scss`; counter-culture
keeps its record sleeve there.

Example (counter-culture's picks: masthead `custom`, five groups from the sides
of a record, `leader`, `alternate`, `columns: 2`, strips before two groups):

```js
menuBoard: {
  masthead: 'split', mastheadPhoto: { n: 3, alt: 'The counter' },
  rowStyle: 'leader', ground: 'alternate', columns: 2,
  groups: [
    { title: 'Breakfast', kicker: 'A-Side', label: 'A', sections: ['Sound Check', 'Main Stage'] },
    { title: 'Lunch', kicker: 'B-Side', label: 'B', sections: ['Handheld Hits'],
      photos: [{ n: 2, alt: 'Egg rolls', cap: 'Rick Ruben Egg Rolls, from Sound Check' }] },
  ],
}
```

`npm run menu:siblings` (run in the client repo) reads the `menuBoard` block of
every sibling repo beside it and fails when the new picks differ from any one
of them on fewer than 2 of the six axes (masthead, grouping, row style, ground,
photos, columns). Each option is a real visual change: `plain` is a light
centred masthead, `photo` a full-bleed photo, `split` text beside a photo;
`single` ground centres the group heads between rules; `columns: 1` is a
ledger (section name left, dishes in one measure beside it); `cards` shows dish
photos in a grid; `photoStyle: 'header'` puts a group photo behind its header; `inline` sets
the price after the name with a dash, `under` on its own line.

Phase 3 therefore picks settings, writes them to `design-notes.md`, and
designs only the masthead if no built-in one fits. A change the settings
cannot express goes into the template, never a fork of the board in one site.
Existing sites keep their own `menu-board.njk` (seeded) until moved to the
component by a separate sync.

**Vary it, so no two sites look alike.** Pick one value per axis and write
the picks in `design-notes.md` under "Menu page". Phase 3 step 1 reads the
siblings' picks, and a new site must differ from each sibling on at least two
axes.

| Axis | Options |
| --- | --- |
| Masthead device | photo as a record sleeve, chalkboard, ticket or check, wine-list cover, photo split, the printed menu's cover redrawn |
| Grouping | sides, courses, day-parts, stations, bar and kitchen, none (a single list, six sections or fewer) |
| Row style | dotted leader, right price column, price inline after the name, price under the name |
| Ground rhythm | alternating light and dark bands, one ground with rules, paper texture, one dark group |
| Photos | strips between groups, a sticky side photo (lg), a photo per group header, none (fine-dining list) |
| Columns | two (dense diner menus), one wide measure (wine, tasting), a card grid (only when 88 has dish photos) |

**Mechanics that bite:**
- 88.js re-sorts the direct children of `[data-88-schedule]`, so sections
  must stay direct children. Group by drawing group headers and photo strips
  between sections, never by wrapping sections. Key the grouping by 88
  section name (`menuBoard.groups`; a hand-built board uses a lookup in
  `menuOverlay.js`).
- A renamed section in 88 drops out of its group: the build prints a
  `[menu]` warning. Fix the overlay key.
- Keep the `data-88-field="description"` `<p>` on every section and item,
  `hidden` when empty. 88.js fills it and unhides it live.
- Restyle `<template data-88-item-template>` and `data-88-section-template`
  to match the new look. Otherwise a dish added in 88 later renders in the
  stock style.
- The base `[id]{scroll-margin-top}` beats Tailwind `scroll-mt-*`. Set the
  anchor scroll-margin in the site CSS, after the base rule.
- Check widths 375 (no x-scroll), 1440 and about 1900×1040, the owner's
  window.

**Proof that it is live.** Fetch the page with `cache: 'no-store'` and
compare that HTML with the DOM after 88.js has run. A note edited in 88 since
the build shows up only in the DOM. The feed caches for 1 minute.

## The Menus dropdown in the nav

A nav item written `{ label: 'Menus', href: menuLink(), children: 'siteMenus' }` in
`client.js` becomes a dropdown with one entry per menu in the feed. `lib/site.js`
fills `children` at build time (`navMenuChildren()` in `lib/site-menu.js`), before
any template reads `client.nav`: each entry links to the anchor the board draws for
that menu (`/menus/#<slug>`), or to 88's page for it when `menuSubdomain` is on. With
no `menu-cache.json`, or a feed with a single menu, the item stays the plain link it
is, so the same line is safe on every site. On the menu subdomain without a feed,
`client.menuPages` (`{ name, slug }`) feed the same dropdown. `children` may also be a
hand-written list of `{ label, href, note? }`.

## Staging demo accounts (prospect previews)

`EIGHTY_EIGHT_ORIGIN` and `EIGHTY_EIGHT_ID` point a build at another 88:
`lib/site.js` rewrites every 88 order, reserve and frame URL and the embed
script, and `lib/site-menu.js` `feedSource()` picks the feed.

```bash
EIGHTY_EIGHT_ORIGIN=https://test.88restaurants.com EIGHTY_EIGHT_ID=<slug> npm run menu:refresh
EIGHTY_EIGHT_ORIGIN=https://test.88restaurants.com EIGHTY_EIGHT_ID=<slug> PATH_PREFIX=/<site>/ npm run build:preview
```

**The slug rule.** Link a prospect by the staging restaurant's SLUG, never its
numeric id. A staging refresh reuses ids, so an id can end up as some real
restaurant's; a slug that no longer exists just 404s and the page falls back
to the snapshot.

**Guards.**
- `deploy.sh` refuses every mode but `preview` while either variable is set
  (`--dry-run` and `production` included).
- An Order button needs `client.id`, `urls.order` and `onlineOrdering`; with
  no id the 88-shaped order and reserve links are dropped, not left dead.
- A built page that names a non-production 88 origin must be `noindex`
  (the site-check skill reports it as an error). Preview builds already are.
- `src/88-demo.json`, when present, is copied to `/88-demo.json` on preview
  builds only (the demo's own record of the staging account). It is never in
  a production build.

## After a staging reseed

Staging data is refreshed from time to time. A demo account can vanish or
change: rerun `npm run menu:refresh` with the same variables, rebuild, run
`menu:parity`, redeploy the preview. A 404 slug is the signal to recreate the
account (the page is still correct as a snapshot until then).

## Editing a demo's menu

Edit the demo in place: in the staging admin, or with a scoped
`bin/rails runner` that finds the restaurant by slug and updates its
`DeliveryMenu` (section) or item rows. Then mirror the edit in
`src/88-demo.json`, so a later seed and the production import at signing
carry it. A reseed with `REPLACE=1` deletes and recreates the demo: the id
changes, and settings made by hand are lost (online ordering switched off,
for one). `dokku` exists only on the staging host, so run it through ssh:
`ssh dokku@50.116.25.53 'run eighty-eight-staging bin/rails demo:seed DEMO_URL=… DRY_RUN=1'`.
After an edit, the page shows it within about 2 minutes. `menu:refresh`
plus a rebuild only updates the HTML a page shows before 88.js runs.
