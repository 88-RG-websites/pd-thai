---
name: 2-site-build
description: >
  Phase 2 of a client site build: choose the design direction, write theme.js
  (palette, type, shape and motion) and client.js (all copy, SEO, pages,
  platform ids), generate favicons and the OG image, and get the site
  building. Runs in the client repo after 1-site-setup.
---

# 2 · Build: direction, theme, content

First read `.claude/skills/build-client-site/references/handoff.md` and do its
"at the start" steps. Then load the `frontend-design` skill.

Read from `extraction.json`: name, type, facts, brand colours and fonts, image
list, vibe notes, `domain`, `geo`, `legacyUrls`, `ordering`. Read the Brief in
`BUILD.md`: where the user said to keep their colours or fonts, that overrides
the direction tables. Look at `extraction/legacy-desktop.png` once, for the
vibe.

References: `references/theming.md` (direction, palette, type, theme.js,
favicons), `references/content.md` (copy, pages, SEO, platform ids), and
`template-map.md` at the repo root for which key feeds which section. Open a
component only to change it.

## Mandates

- **A complete rework, clearly better than the source.** The old site's
  colours, logo and photos inform the brand; layout, type and polish come from
  the template and your judgment. Never clone the old layout. The report says
  "inspired by", not "matched to".
- **No template look.** Pick a design direction (upscale-minimal, warm-classic,
  casual-expressive, bold-modern) from the research and commit to it across
  palette, fonts, shape tokens and motion. Two consecutive builds should read
  as different designers' work. The structural half of this is phase 3.

## Steps

1. **Direction first.** Choose it, and write it into `BUILD.md` Decisions with
   the reason from the research, before any token.
2. **`theme.js`**: colour scales (plus `accent` when the brand makes a bad
   button), fonts and `googleFontsUrl` with the weights actually used, overlay,
   radii, shadows, motion, `meta.tileColor`, `galleryTone`,
   `style.galleryLayout` (`'asymmetric'` default, `'rows'` for a justified
   gallery; vary against siblings), and the presence flags for sections the
   client has content for. `heroBar` and `carousel`
   stay off (the kit's defaults; the About card carries the facts, the
   `homeWall` carries the photos). Shape variants stay stock
   (theming.md, "theme.js checklist").
   Then `npm run fonts` to self-host the faces, and commit what it writes.
3. **Type against the face.** Re-measure the display face's ink and adjust the
   line-height ladder and tracking in this repo's `tailwind.config.js`
   (theming.md, "The leading ladder" and "Fonts").
4. **`client.js`**: every block in `template-map.md`, written per
   `content.md`: copy, SEO strings and schema fields, `hoursSchedule`,
   contact, `domain`, `geo`, `cuisines`, `heroImages` (each with
   `width`/`height`/`alt`/`focus`, portrait crops where the source allows; **the first
   slide is the clean exterior shot when the client has one**, cropped below the sign if the
   header wordmark would otherwise sit on the real sign),
   `nav`, `ctas` (with `short` labels), `menuCards`, `homeWall` (9, from
   phase 1), `legacyRedirects.js`. The template ships these as defaults; pick
   each against the sibling builds and record the pick in BUILD.md Decisions:
   - **About:** `about.layout` `'image-right'` | `'image-left'` | `'collage'`
     (collage takes `about.images`, 2–3 `{src, alt, width, height, focus}`;
     fewer than two falls back to image-right). The paragraphs share one size
     and colour, set once on `.about-copy`: never add `text-*` classes to them.
   - **Hero film:** a video from the client goes in `client.heroVideo`
     `{ src, srcMobile, poster }` and the hero plays it, then the photos. Never
     a separate reel or video section. `heroText` is `'bottom-left'` by
     default once a film is set, `'center'` otherwise.
   - **Nav dropdowns:** an item may carry `children` `[{label, href, note?}]`
     where it fits (private events, a group of pages). A Menus dropdown is the
     item `{ label: 'Menus', href: menuLink(), children: 'siteMenus' }`, filled
     from the 88 menu feed at build and a plain link when the feed has one
     menu or none. Keep the top level to what fits at 1024 (header_center is
     forbidden).
   - **Footer:** `footer.groups` `[{title, links:[{label, href}]}]` for a long
     link list; every `socials` network renders an icon (the template draws
     facebook, instagram, tiktok, youtube, pinterest, threads, tripadvisor,
     linkedin, x): an unknown network gets a generic link icon, so check it.
   - **Catering request:** `forms.catering` (the 88 form slug) turns the
     catering band's button into a site button that opens the form in a
     `<dialog>`. Without it the button is the old `ctaHref` link.
   - **Photos:** every `galleryImages[]` entry has `kind` and `focus` (phase 1).
   **Reviews:** when the business has a Google listing, turn them on per
   `/google-reviews` Part A (Maps URL, backfill, commit `reviews-cache.json`),
   with `display.min_rating: 5`: the site shows 5-star reviews only, and with
   fewer than three 5-star text reviews they stay off. The FAQ is the last
   section before the footer: do not move it.
   Registering for the monthly cron waits for production (Part B).
5. **Extra pages** only where the business has real content (content.md,
   "Which pages exist"). Every page, stock ones included, gets its own
   `client.seo.<slug>.title`. Read the generated FAQ (`faq.js`) once the data
   is real, then place the owner's SEO keyword group in it (`neighborhood`,
   `faq.extra`; content.md, "The FAQ is generated"). Stop at any `BLOCKING` question per the contract.
6. **Favicons and `og-image.jpg`** (JPEG or PNG, never webp) (theming.md, "Generated assets"). Look at
   the 32px favicon before accepting it.
7. **88 admin style values: propose, never write.** The forms, widget and
   sticky order footer are drawn by 88 from the restaurant's own settings, so
   they only match the site when those are set. Write the exact values into
   BUILD.md ("88 admin style values") and ask the owner; nothing is written to
   88 without their yes in chat. After a yes, the write follows
   `~/.claude/context/browser-access.md` "88 production writes" (one
   restaurant at a time: the Become lock, the role bar before each save).
   - Forms and widget, "More options": Button corners and Field corners =
     the theme radius (0 on a square site: the "Sharp" preset), Borders colour
     from the theme, Font "Match my site".
   - Order footer (Settings › Website › Order footer): its Font defaults to
     Noto Sans, not the page font. Set More options › Font to "Match my site"
     (it inherits the body font), or, when the site's buttons use the display
     face, "Google font" with that family; Look › Corners = the theme radius
     (Square / Slightly rounded 6 / Rounded 12 / Pill).
8. `npm run build` passes, then `git diff` the built CSS against the previous
   build if you touched a comment in a scanned file: a prose word that is also
   a utility name ships a stray rule.

## Not choices

- `header` is always `'header'`, and the hero photography is never dimmed
  (theming.md, "Two things that are not choices").
- No standalone reel, video or show-reel band: video is `client.heroVideo`.
  The FAQ stays last; the footer is never reordered above it.
- Menu content stays in the ordering iframe.
- This repo is the client's own: new variants or restructured sections are
  allowed when the direction needs them. The template's plumbing
  (`theme-vars.njk`, base layout mechanics) is not. A bug fix to a
  template-owned component goes under Port upstream as it is made.

## Record in BUILD.md

- **Decisions:** direction and why; About layout and gallery layout (and what
  the siblings used); palette (anchored on what); accent and
  button label colour (with the measured ratio); fonts and why; measured ink
  and the ladder change; pages added and the source each rests on; anything
  derived from cuisine/vibe rather than extracted.
- **Follow-ups:** `client.id` if unknown (headline item), demo-id stand-in if
  used, reviews cron registration after production (`/google-reviews` Part B)
  or why reviews are off, low-res logo, the 88 admin style values awaiting the
  owner's yes (forms, widget, order footer), anything invented for lack of a source.
- **Log:** one line.

Then `Next: /clear, then /3-site-signature`.
