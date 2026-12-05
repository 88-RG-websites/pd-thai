# Template map

What each page and section is, what switches it on, what ground it sits on and
which `client.js` keys it reads. Read this instead of opening the components to
learn them. It is the mechanical half; the design judgment (direction, palette,
type) lives in the build skills.

**Keep it true.** When a component gains a key, a variant or a new ground,
update its row here in the same commit.

## Pages

| URL | File | Exists when | Heading | Notes |
| --- | --- | --- | --- | --- |
| `/` | `index.njk` | always | `hero_title` is the h1 | order below |
| `/menus/` | `menus.njk` | `client.menuSubdomain` off | sr-only h1 from `menus.pageHeading` (falls back to `menus.title`) | the site's own menu board when `menu-cache.json` exists (`site-menu.md`); else ordering iframe with `client.id`; menu cards without. `viewportPage` when the iframe shows: page scroll locked, no footer, the frame fills `<main>` below the header's real height |
| `/menus/` (redirect) | `menus-moved.njk` | `client.menuSubdomain` on | — | sends old links to `menu.<domain>`; see `menus.md` |
| `/gallery/` | `gallery.njk` | always | `gallery.title` as a screen-reader-only h1 (default "Explore " + name — set it); no visible title | `theme.style.galleryLayout`: an asymmetric dense grid (`.agrid`, the default) or justified rows (`.jrows`), edge to edge, one tile gap of padding, on a `bg-secondary-700` wrapper; + optional masonry; includes `gallery-modal` once |
| `/events/` | `events.njk` | `theme.components.events` **and** `client.id` | `events.title` as h1 | `events` + `events-inquiry` (party form) |
| `/employment/` | `employment.njk` | `theme.components.employment` **and** `client.id` | `employment.title` as h1 | pitch beside the job-application form |
| `/404.html` | `404.njk` | always, out of collections | `notFound.title` | serving it is host config |
| legacy stubs | `legacy-redirects.njk` | one per `legacyRedirects.js` entry | — | out of collections; name them in `deploy.sh`'s pre-rsync loop; no `\| url` |

Gated pages use a computed `permalink` in `<page>.11tydata.js`: off means
never written, so no orphan page and no sitemap entry. Pages without a hero set
`solidHeader: true` and open with `section section-first` (events, employment,
404: the section's own top padding clears the fixed header, no wrapper pads
the page). `/gallery/` and `/menus/` keep a `pt-[var(--header-height)]` ground
wrapper on purpose: the photo wall and the ordering frame run to the edge on
the chrome's colour. Every new page
needs a `client.seo.<slug>` entry (its title and description) and a
`client.nav` entry. `viewportPage` also puts `.viewport-page` on `<html>` to
release `scrollbar-gutter: stable`, which would otherwise paint a dark strip
beside the embed's own scrollbar. The same fenced block in `styles.scss`
makes `<body>` a column on that page: the header (a direct child of `<body>`)
joins the flow as `sticky`, and `<main>` takes exactly the height left, so
the embed is `flex-1 min-h-0` and no header height is written anywhere. A
header that floats below the top edge sets `--header-top` (reserved as its
margin there), and one whose logo hangs past the bar sets `--header-overhang`
(`<main>`'s top padding there). A header wrapped in anything else stays out of
flow, and `<main>` pads by `--header-height` as before. Measure with
`scripts/test/menu-frame.mjs` (`menus.md`).

## Homepage, in order

| # | Slot | Gate | Variants | Ground |
| --- | --- | --- | --- | --- |
| — | `seam-defs` | `style.seam` ≠ none, or `about_seam` / `menus_schedule` chosen | — | none (clip paths) |
| 1 | `hero` (+ `hero-bar`) | always; the bar needs `components.heroBar` (off by default) **and** a `heroBar.hoursNote` | — | photograph (ink under the slides); bar `heroBarTone` dark (secondary-700) / brand (primary-600) |
| 2 | `info` | `components.info` set | `info` / `info_two` | secondary-50 |
| 3 | `about` | always; the visit card inside `about` shows when `heroBar` is off and `client.about.info` is not `false` | `about` / `about_parallax` / `about_seam` | white / photo / secondary-50 |
| 4 | `menus` | always | `menus` (copy left, cards right from lg; a bento at exactly three cards) / `menus_schedule` | secondary-50 / secondary-700 `ground-ink` |
| 5 | `photos` (the wall) | `components.homeWall` (default `'mosaic'`; `''` = off) | `'mosaic'` / `'strip'` / `'bento'`; wins over the carousel when both are set | `galleryTone` dark (secondary-700) / brand (primary-900) / ink (secondary-900), never white or secondary-50 |
| 5 | `carousel` | `components.carousel` (off by default; set `homeWall` to `''` too) | — | white |
| 6 | `reserve` | `client.id` | — | photo (`bg-fixed`, the one stock parallax) |
| 7 | `catering` | `components.catering`; the button opens a dialog when `client.forms.catering` and `client.id` are set | — | secondary-800 `ground-ink` |
| 8 | `parallax-break` | `components.parallaxBreak` | — | bare photo band, no reveal |
| 9 | `visit` | `components.visit` (off by default: the About card is the one detailed hours/address surface) | — | white |
| 10 | `reviews` | `client.reviews` block present (see `reviews.md`) **and** at least three 5-star reviews (only 5-star ones are drawn) | — | secondary-50; white when the newsletter is off and `contact` is the tinted variant |
| 11 | `gallery` (+ `gallery-masonry`) | `components.galleryOnHome` (+ `galleryMasonry`) | — | `galleryTone` dark (secondary-700) / brand (primary-900); masonry white |
| 12 | `newsletter` | `components.newsletter` **and** `client.id` | — | primary-600 |
| 13 | `contact` | always | `contact` / `contact_with_image` / `contact_with_map` / `contact_with_parallax` (columns end flush; `contact.promo` is the balancing tile) | secondary-50 / white / white / photo |
| 14 | `faq` | `components.faq` (on) and entries in `src/_data/faq.js` (+ `client.neighborhood`, `client.faq.extra`: the SEO keyword hooks; `client.onlineOrdering` gates the ordering question). **Always the last `<section>` before the footer** (`site-check --strict` asserts it) | — | the opposite of contact's: white after `contact` (secondary-50) and `contact_with_parallax`, secondary-50 after `contact_with_image` / `contact_with_map` |
| — | `gallery-modal` | `homeWall` or `galleryOnHome`; included once per page by `index.njk` / `gallery.njk` | — | fixed overlay, outside every section |
| — | `footer` | always (not on `viewportPage`) | — | secondary-700 |

Stock grounds run hero photo / about white / menus secondary-50 / wall dark
(`galleryTone`, secondary-700 by default; `brand` and `ink` also) / reserve
photo / newsletter primary-600 / contact secondary-50 / faq white, then the
secondary-700 footer, so no two neighbours share one. With `visit` on it
slots in white after reserve; reviews, when on, sit on secondary-50 before the
newsletter and go white if the newsletter is off and contact is the tinted
variant. The FAQ takes the opposite of whatever contact is, and nothing may
follow it but the footer. A `menus_schedule` band is secondary-700
`ground-ink`, so with it set `galleryTone` to `ink` or `brand` or the wall and
the menus merge. The wall is never white or secondary-50 (menus above it is
secondary-50). Switching a
section on or off, changing a variant or reordering means re-deriving that
sequence, and checking what is *inside* the neighbours first: a section whose
cards are `bg-secondary-50` cannot sit on secondary-50. Tinted bands use
`bg-secondary-50`, never a Tailwind grey. `ground-ink` / `ground-photo`
relight the eyebrow on dark grounds.

## Shell

- **Header**: `header.njk` always (`header_center` exists but is rejected for
  builds). Both variants share `id="main-header"` and the `#mobile-menu`
  `<dialog>`; `assets/js/header.js` drives the scroll state (`.is-scrolled`
  tints and blurs the bar) and the slide-over. The dialog is what lets the menu
  clear 88's order footer; see "The 88 layers" in
  `~/.claude/context/client-site.md`. `header_center`
  also sets `is-header-center` on `<body>`, which re-anchors
  `--header-height` for its taller bar and, from 1024px, sets `--header-top`
  (its `lg:top-16`) and `--header-overhang` (the plaque past the bar) for the
  menu page. A variant that changes either must change its token with it.
  Until the bar tints, the nav and logo
  carry their own shadows; the hamburger needs a `drop-shadow` filter rather
  than `text-shadow`, because it is an SVG stroke (`.nav-toggle`).
  **Bar and logo (the v2 kit):** the bar sits in `.container-wide` at a fixed
  height, `--header-height` (4rem, 4.5rem from lg, declared on `:root, :host`
  so the menu subdomain's shadow root has it too), and the logo fills it:
  `.nav-logo` is `calc(var(--header-height) - 4px)` tall (60px / 68px), width
  from the file, capped so it never runs into the hamburger on a phone. The
  `cta.short` label shows below `xl`, the full label from `xl`. A wide wordmark
  can overflow at 1024 with five links and two CTAs: measure 1024/1280/1400
  after any logo or nav change (the header-height table in `design-review.md`).
  **Logo lift and centred links (2026-12-02):** over the hero the logo is
  scaled up from its top-left (`--logo-lift`: 1.35 below lg, 1.15 at lg, 1.5
  from xl) and eases back to 1 on `.is-scrolled`; a transform, so the bar
  height never moves. From lg the nav is a `minmax(0,1fr) auto minmax(0,1fr)`
  grid: logo left, links on the bar's true centre, CTAs right. With more than
  five nav entries the full CTA labels and wide gaps wait for 2xl.
  **Dropdowns:** a `client.nav` item with `children` (`{label, href, note?}`)
  draws a desktop panel and a drawer accordion (`assets/js/nav-dropdowns.js`,
  `data-dropdown` / `-toggle` / `-panel`); an item without `href` is the
  toggle itself. `children: 'siteMenus'` is filled in `lib/site.js` from the
  site menu feed (or `menuPages` on the subdomain) and stays a plain link
  under two menus. `src/_88/header.njk` draws flat links (88 strips scripts);
  the footer, 404 and `header_center` expand an href-less item into its
  children.
  **Drawer** (`mobile-menu.njk`): the top bar repeats the header's (height
  `--header-height` + 1px for its rule, same gutter, logo at its in-bar height,
  close X where the hamburger is); the panel takes focus itself
  (`tabindex="-1"` + `header.js` focusing it with `preventScroll`), with
  `overflow: clip`, so opening never scrolls it sideways; a Call · Directions
  row (`tel:` and `googleMapsUrl`, label from `contact.labels.directions`)
  sits under the links and drops a half when its data is missing. With
  `callButtons: false` (the template default) the Call half is gone too.
- **Reserve** (`reserve.njk`): from lg a dark glass panel in two columns: heading,
  copy and the facts (hours, phone, `reserve.note`, dated closures) on the
  left, the widget on the right; stacked, heading and copy, then the widget,
  then the facts. The widget's slot is framed with `.embed-frame` (a border in
  the theme's card radius, nothing else, no clipping: the widget's pickers
  open past its box); the 88 forms (contact, newsletter, events, employment,
  the catering dialog) take the same frame (`forms.md`).
- **Skip link**: `base.njk` opens `<body>` with a "Skip to content" link,
  visible only on focus, to `<main id="main" tabindex="-1">`. No component
  may take `id="main"`.
- **Nav and CTAs are data.** `client.nav` is `{label, href}`; the header adds
  the leading `/`. `client.ctas` is `{label, short, href}` (`[]` for none) and
  renders in **three** places (header bar, hero, mobile menu), with `href`
  interpolated verbatim, so a CTA aimed at a homepage section is written
  `/#reserve`. `short` is the header's label below `xl` (and `header_center`'s).
- **Hero**: only the first slide loads with the page (`fetchpriority="high"`);
  the rest ship `data-src`/`data-srcset` and `assets/js/hero.js` promotes them
  at load. A new hero variant must do the same, because `loading="lazy"` fetches
  every stacked slide at once. No scrim: text and buttons carry their own
  shadows, and `#main-header::before` is a soft top gradient that fades as the
  bar tints. The shell is `.container-wide`; the slider sits on `bg-secondary-900`
  so a crossfade dips instead of flashing white; slides fade over 1.2s.
  `assets/js/hero.js` runs one timer (`data-hero-delay` on the slider, from
  `client.heroDelay`, 5000; 4000 when the markup has none, so an older hero
  keeps its pace) that moves the slide, its `is-active` class and its pill.
  `[data-hero-pills]` (a `.hero-pills` row at the foot of `.hero-pane`) gets one
  `.hero-pill` per photo, filled over `--hero-delay` in `--hero-pill` (default
  white; set it on the `.hero-pills` row); with pills present a click
  on the photo advances too (links and buttons keep their own click). The
  slow push-in drift is CSS on `.is-active`. When the first slide has a
  `tagline`, every slide gets a `.hero-copy-slide[data-hero-copy]` (tagline,
  optional `blurb`; a slide without one shows `hero_subtitle`) that swaps with
  its photo; the h1 never moves. Under `prefers-reduced-motion` the drift
  stops and the crossfade, pills and click stay (a frozen hero reads as
  broken). Each slide carries `width`/`height` (no reflow) and `focus` (its
  `object-position`).
- **Hero film** (`client.heroVideo` `{src, srcMobile, poster}`, null by
  default): `hero.njk` draws a muted `<video data-hero-intro>` over the slides
  plus a Skip button (top right, clear of 88's order footer);
  `assets/js/hero-film.js` loads and plays it once (dropped for reduced motion
  and Save-Data; ends on ended, error, Skip, a refused play or an 8s stall),
  then sends `hero:intro-done` and `hero.js` starts the photos from slide 1.
  Pills and pane clicks wait for it. Never a separate reel band.
  `client.heroText` is `'bottom-left'` (default with a film) or `'center'`.
- **Hero info bar** (`hero-bar.njk`): off by default, and an owner-rejected
  pattern on the v2 sites. The address, grouped hours, phone and socials live
  in the About card instead. Turning `components.heroBar` on renders the strip
  and hides the card, so the facts never print twice.
- **About** (`about.njk`, `about_parallax.njk`, `about_seam.njk`): the three
  description paragraphs sit in `.about-copy`, which carries their one size and
  colour; a paragraph there has no `text-*` size or colour class
  (`site-check --strict` asserts the wrapper and the absence). `about.layout`
  (`'image-right'` default, `'image-left'`, `'collage'`; `lib/site.js` falls back
  to image-right for a collage with under two photos) arranges `about.njk`;
  `about.images` (2-3 `{src, alt, width, height, focus}`) feed the collage,
  drawn in flow on the left: one large and one or two smaller, no absolute
  positioning.
- **About card** (`about.njk`, `.about-card`, `id="visit-info"`): copy beside a
  sticky photo from lg (`about.imageWidth`/`imageHeight` reserve its
  box), and under the copy (outside `.about-copy`) the card: `heroBar.hoursNote` as its headline line
  (omit to drop it), address with a Directions link, phone, hours from
  `hours.groups`, socials as text (`socialText`). Row labels come from
  `contact.labels`. `about.info: false` hides it.
- **Hours** print from `client.hours.groups` (`{days, daysLong, time, closed}`,
  derived from `hoursSchedule` by `lib/site.js`; a typed `hours.groups` wins) in
  the About card, `visit`, `contact_with_*`, `info` and `info_two`: grouped
  (Mon–Thu), compact, beside address and phone; no timeline bars, no
  full-width table.
- **Dated closures** (`hours.closures`, optional): `[{ from, to?, label }]` in
  ISO dates, a run of consecutive days as one entry. `lib/site.js` drops a
  group once it has ended (build time, the restaurant's `timezone`) and adds
  `dates` ("Dec 24–25") and `when` ("Thu–Fri, Dec 24–25"). They print as one
  "Closed:" line under the hours (`closuresNote` in `macros/hours.njk`, called
  after every `hoursList`), one sentence in `reserve` (`reserve.closuresNote`, `{dates}` placeholder), a line in `llms.txt`
  (the label is `hours.closuresLabel`, default "Closed"),
  and `specialOpeningHoursSpecification` in the schema. Empty prints nothing.
  The build is the only clock: a past closure stays on a deployed page until
  the next deploy (the schema's `validThrough` expires on its own), so empty
  the list after the last date. The 88 admin is separate: mirror the dates in
  Special Days (reservations) and Order Block (online orders).
- **Homepage wall** (`photos.njk`, `theme.components.homeWall`): a full-bleed
  `.hwall` (`--mosaic` / `--strip` / `--bento`) of `client.homeWall` (9
  entries; empty falls back to the first 9 `galleryImages`; fewer than 9
  leaves holes). Tiles are placed by `grid-template-areas` per width; tile 1
  is the feature, tile 9 the wide strip in the last row, tile 8 drops out
  below 640px. `.wall-section` pads one tile gap (`--wgap`: 6px, 10px from
  1024, 12px from 1280) on all four sides, so top and bottom are equal; the
  heading is screen-reader only. The button (`gallery.ctaLabel`, default "View
  the full gallery") is not in the grid: it sits in `.hwall-foot`, which floats
  over the bottom of the wall, centred, inside the same section (`site-check --strict`
  asserts the link is inside it), so no band of its own and no tile has to stay plain for it. Each
  tile reveals on its own beat; the button is not a figure, so the lightbox
  never claims it.
- **Gallery** (`gallery.njk`, `gallery-modal.njk`, `macros/gallery.njk`): the
  page draws `client.galleryTiles` (`lib/site.js`), never `galleryImages`
  itself, which the wall's fallback, the schema image, the carousel and the
  masonry read by position. `galleryTiles` is `galleryImages` in display order
  (`galleryImages[].kind`: no two neighbours of one kind where the mix allows,
  the first photo stays first; `gallery.interleave: false` or no `kind` keeps
  the curated order) plus each tile's packed spans. `theme.style.galleryLayout`
  `'asymmetric'` (default) is `.agrid`: a dense grid, 2 / 3 / 4 columns at
  base / 640 / 1024, cells 0.9 of a column wide-to-tall, each `.gtile` taking its
  `--g2` / `--g3` / `--g4` span (portrait tall, a wide landscape wide, a 2x2
  feature every seventh) and the photo cropped to its cell on its `focus`
  (`object-position`); the spans are packed per column count by simulating the
  browser's placement and searching the closing tiles, so the grid ends with no
  hole at any photo count (`scripts/test/one-shot-defaults.test.mjs`). `'rows'`
  keeps the justified rows below. Rows
  are `.jrows` / `.jtile` (flex-grow by aspect ratio, from each image's
  `width`/`height`; a photo without them is 4:3; rows target 150/190/220/280px
  at base/640/1024/1440, the last row fills like the others, `.jrows` centres
  and from 640px a tile is capped at twice the row height, so a short last
  row sits centred near row height) on `/gallery/` edge to edge, or inside `.container-site`
  under a visible h2 when `galleryOnHome` puts it on the homepage. Dimensions
  come from `src/_data/galleryDims.json` (written by
  `scripts/optimize-gallery.sh`, `--dims-only` to skip tiles) and `client.js`
  adds `width`/`height`/`thumbWidth`/`fullWidth` to each `galleryImages` entry.
  `gallery-modal.njk` is the one lightbox, included once per page by whichever
  page carries a `#gallery-grid`; `gallery.js` lists only the visible tiles.
  `galleryGroundClass(tone)` (the macro) turns `style.galleryTone` into the
  wall's and gallery's ground class.
- **Footer**: `footer.{visitTitle, exploreTitle, extraLinks, groups}`,
  `footerTagline`, logo, nav, address, socials. In `.container-wide`, columns
  brand / visit / links from lg. `lib/site.js` settles the links: `footer.groups`
  (`[{title, links:[{label, href}]}]`) wins and draws one titled column each
  (three across, more wrap); otherwise `nav` (a toggle-only item replaced by its
  children) plus `extraLinks` is one column, or two balanced ones past six links.
  The grid is `1.3fr 1fr 1.3fr` for one links column and `1.3fr 1fr 2fr` for two
  or more, so the columns inside the links cell are even. Every social network is
  an icon (`site-check --strict` asserts an `<svg>` in each footer social link).
- **Containers**: `.container-site` (96rem) for body sections,
  `.container-wide` (120rem) for the header, hero and footer; both
  `px-6 lg:px-10 2xl:px-16`. A section that bleeds past `.container-site`
  does its arithmetic against 96rem (`3-site-signature`, signature.md).
- **Social macros** (`macros/social.njk`): `socialIcon`/`socialLinks` (icon
  circles: footer, hero bar), `socialText` (plain text links:
  About card, contact) and the shared `socialKnown` / `socialNames` lists;
  any network with a URL is drawn. The footer draws every network as an icon:
  facebook, instagram, x/twitter, yelp, googleBusiness, tiktok, youtube,
  pinterest, threads, tripadvisor, linkedin, opentable, and any other key as a
  generic link icon with an aria-label, never a text pill. `socialNames` holds
  the spoken names (TikTok, YouTube, X, Google Business…). The last five marks
  are simplified single-colour drawings, not the networks' own files.
- **Head, schema, scripts**: `layouts/base.njk` includes `core/head.njk`
  (title, meta, OG/Twitter, favicons, theme colour), `core/schema.njk` (the
  business node and its `@id`, in `{% block schema %}`) and `core/scripts.njk`.
  The homepage FAQ and its FAQPage schema come from `src/_data/faq.js`, which
  reads `client.js`/`theme.js`. The FAQ carries the client's SEO keyword group:
  `neighborhood` and `faq.extra` (`content.md`, "The FAQ is generated").

## client.js, block by block

Titles fall back to a template default (`{{ client.x.title or "Default" }}`);
`eyebrow` / `subtitle` / `lede` render only when truthy, so `''` hides them.
Templates hardcode nothing, so new copy means a new key here first.

**Identity and schema**: `name`, `restaurantName` (display name, any business
type), `shortName`, `businessType` (schema.org type), `cuisine` (copy label;
`''` for non-restaurants), `cuisines` (schema filing terms), `priceRange`,
`domain` (the host the box serves), `geo`, `locale`, `timezone`, `logo`
(`{src, alt, width, height}`), `ogImage` (JPEG or PNG, never webp) and
`ogImageAlt`, `socialMedia` (empty values drop out of `sameAs`),
`description` (schema, distinct from `seo.index.description`), `areaServed`,
`currenciesAccepted`, `paymentAccepted`, `acceptsReservations`.

**Contact facts**: `address`, `phone`, `email`, `hoursSchedule` (the one
source of hours: 12h rows as guests read them, printing whichever of
`lunch`/`dinner` exists; `lib/site.js` derives the schema windows,
`hours.opens`/`closes` and the printed `hours.groups`, never typed; a typed
`hours.groups` overrides the derivation). Day labels parse as "Monday",
"Mon - Thu", "Fri & Sat", "Daily" (`parseDays`), `googleMapsUrl`, `googleMapsEmbedUrl`.

**Platform**: `id` (88restaurants; `''` = no ordering, reserve, newsletter,
events or employment), `urls` (every platform link; templates never build
one; set only `order`/`reserve`/`menusFrame`, and `lib/site.js` derives
`menus`/`menusAbsolute`/`embedScript`), `menuLink('<slug>', <scheduleId>)` for menu links (`menus.md`),
`menuSubdomain`, `forms` (slugs for `contact`, `newsletter`, `partyInquiry`,
`employment`, `catering`; `forms.md`), `questionsTab` (`{label, position}` or `null`).

**SEO**: `seo.<page-slug>` = `{title, description}` (resolved in
`eleventyComputed.js`) is each page's `<title>` and meta description, `404`
included. Pages set neither in frontmatter; an older client page's own
`seoTitle` still wins where it exists. Never `{{ client.* }}` in
frontmatter.

**Per section** (all keys optional unless noted):

| Block | Keys | Read by |
| --- | --- | --- |
| hero | `hero_eyebrow`, `hero_title`, `hero_subtitle`, `heroImages` (`{src, portrait, width, height, alt, focus, tagline?, blurb?}`), `heroDelay` (ms per photo, 5000), `heroPause` (play/pause toggle on a centred hero, true) | hero |
| `heroBar` | `hoursNote` (one line; `''` hides the strip, and is the About card's headline line), `addressLabel`, `hoursLabel`, `phoneLabel`, `social` (bool, adds a cell), `socialLabel` (also the About card's socials label) | hero-bar, about |
| `info` | `hoursTitle`, `contactTitle`, `images` | info, info_two |
| `about` | `eyebrow`, `image`, `imageAlt`, `imageWidth`/`imageHeight` (the photo's pixels), `info` (`false` hides the visit card), `tagline` (seam only), `layout` (`'image-right'` \| `'image-left'` \| `'collage'`), `images` (collage); copy in `about_title`, `about_desc_one/two/three` | about* |
| `menus` | `eyebrow`, `title`, `subtitle` (short: it sits beside the cards from lg), `pageHeading`; schedule variant adds `image`, `imageAlt`, `ctaLabel`, `orderLabel` | menus* |
| `menuCards` | three `{image, pretitle, title, href}` | menus, info_two, `/menus/` without id |
| `serviceRows` | services that are true (schedule variant) | menus_schedule |
| `carousel` + `carouselImages` | (opt-in: `components.carousel`, `homeWall: ''`) `eyebrow`, `title`, `subtitle`; images as `{src, full}` pairs, `src` a ~1200px `m*.webp` (empty falls back to gallery masters, silently heavy) | carousel |
| `reserve` | `eyebrow`, `title`, `image`, `body`, `note` (`{phone}` becomes a tel: link) | reserve |
| `catering` | `eyebrow`, `title`, `lede`, `image(Alt)`, `secondImage(Alt)`, `ctaLabel`, `ctaHref`, `ctaNote`, `dialogTitle`; `forms.catering` makes the button open the form in a dialog | catering, form-dialog |
| `parallaxBreak` | `image` | parallax-break |
| `visit` | `eyebrow`, `title`, `lede`, `addressLabel`, `hoursLabel`, `contactLabel`, `mapLinkLabel` (contact variants reuse these labels) | visit, contact_with_* |
| `reviews` | `eyebrow`, `title`, `google_maps_url`, `display` (`min_rating: 5`: the site shows 5-star reviews only) | reviews (`reviews.md`) |
| `gallery` + `galleryImages` | `eyebrow`, `title`, `ctaLabel` (the wall's button), `moreEyebrow`, `moreTitle`, `interleave` (`false` keeps the written order); images `{thumb, full, alt, kind, focus}` (`kind`: food \| room \| drink \| people \| exterior \| detail) plus `width`, `height`, `thumbWidth`, `fullWidth` filled from `galleryDims.json` | gallery, gallery-masonry, photos |
| `homeWall` | 9 photos from `galleryImages`, tile order (empty = the first 9); tile 1 is the feature, tile 9 the wide strip | photos |
| `newsletter` | `eyebrow`, `title`, `lede` (what the list sends) | newsletter |
| `contact` | `eyebrow`, `title`, `lede`, `reachTitle`, `formTitle`, `promo`, `image(Alt)`, `labels` (`{address, phone, email, hours, directions}`, read by the About card, the drawer and the contact/visit/info variants); map variant adds `mapTitle`, `dayLabel`, `lunchLabel`, `dinnerLabel` | contact* |
| `events` | `eyebrow`, `title`, `lede`, `image(Alt)`, `notes`, `formEyebrow`, `formTitle`, `formLede`, `reachTitle`, `reachBody` | events, events-inquiry |
| `employment` | `eyebrow`, `title`, `lede`, `pitch`, `points`, `tagline`, `emailNote` | employment page |
| `footer`, `footerTagline` | `visitTitle`, `exploreTitle`, `extraLinks`, `groups`; see Shell | footer |
| `notFound` | `eyebrow`, `title`, `lede`, `homeLabel` | 404 |

## Section building blocks

New or rebuilt sections use `.section` (vertical rhythm; `.section-first` for
a page's opening section when there is no hero), `.container-site` (96rem
body shell; `.container-wide`, 120rem, is for the header, hero and footer;
gutters `px-6 lg:px-10 2xl:px-16`), `.lift` (hover lift on a card or tile,
placed on the element inside the `[data-reveal]` wrapper, never on it),
`.section-head` + `.eyebrow` + `.section-title` + `.lede`,
`.card-grid` and `.panel` from `styles.scss`. Headings take one of three
shapes: a centred `.section-head` (full-width sections), a heading in the copy
column (split layouts: `text-center lg:text-left`), or a heading in a `.panel`
(parallax variants: left-aligned inside the card). A heading that leaves the
centre takes `lg:after:mx-0` (`after:mx-0` in a panel) so `titleRule` follows
it. Reveal: `data-reveal="up"` on the head and `data-reveal="up"
data-reveal-delay="1"` on the body. A body that is a list of cards, tiles or
rows reveals per item (`data-reveal-delay="{{ (loop.index0 % 4) + 1 }}"`):
`[data-reveal]` fires at 15% visible, so one wrapper taller than ~3400px never
fires on a phone. Hero, footer and `parallax-break` stay out of it.
