---
name: 3-site-signature
description: >
  Phase 3 of a client site build: make the themed site structurally its own.
  Pick the variant tuple against sibling builds, build two to four deliberate
  departures from the stock composition, run the polish list, and write
  design-notes.md. Runs in the client repo after 2-site-build.
---

# 3 · Signature: structural departures

First read `.claude/skills/build-client-site/references/handoff.md` and do its
"at the start" steps. Hold the direction recorded in `BUILD.md`; this phase
shapes it, it doesn't re-choose it.

Tokens make two sites look different at a glance; identically ordered
sections in identical shapes are still recognisable as one template. This
phase is where each build gets its own structure. Follow
`references/signature.md`; `template-map.md` has every section's variants and
grounds.

## Steps

1. **Read what the siblings spent.** Each sibling client repo's
   `design-notes.md` (and its `src/index.njk` order). Client repos sit beside
   the template on disk; older ones may be under `~/Software`. Only the notes,
   not the repos. Note each sibling's "Menu page" picks too.
2. **Pick the variant tuple** (signature.md, "The first layer is a tuple"):
   `components.about/menus/contact/homeWall`, `about.layout`,
   `style.galleryLayout`, the opt-in bands, `style.seam`, `style.titleRule`,
   the motion preset. It must differ from every sibling on
   at least three shape-changing slots (`homeWall` is one: pick the wall no
   sibling has, or theme the tiles). Fill any `client.js` keys the chosen
   variants read.
3. **Two to four departures** from the four axes: internal composition,
   ground and value, texture, one signature element. Each encodes something
   true about this client. A departure never adds a standalone video or reel
   band (a film is the hero's, `client.heroVideo`).
4. **Re-derive the grounds** after any change: no two neighbours share one,
   and check what is inside the neighbours first. The FAQ stays the last
   section before the footer.
5. **Polish list.** Every one of these was a client round-trip; do them
   unprompted:
   - `hero_eyebrow` (if any) is white.
   - No backdrop filter on anything that animates at load.
   - Every CTA is one system (same case, tracking, padding): filled
     `btn-accent` beside an outlined twin with `border-transparent`.
   - One left edge per column: heading, body and buttons on one vertical.
   - Check 1024–1279: a two-column row inside a split band needs the column
     measured there, not assumed from 1440 (the widths: 375, 768, 1024, 1280, 1440).
   - Two adjacent seams: the second enters at the x where the first exits.
   - Motion is one family: reveal, hero entrance and title rule share an ease
     and a tempo. Name the preset (quiet / composed / lively).
   - **The premium floor.** Build to both "Owner's recurring calls" lists in
     `4-site-review/references/design-review.md` from the start, not as review
     findings. In short:
     - Photo cards with the text on the image, laid out asymmetrically at equal row heights.
     - An edge-to-edge gallery wall framed by its own gap, with no copy on the page.
     - Google reviews.
     - No blank space beside short copy.
     - Bare form iframes sized to the form.
     - Small legacy photos remade, with the before/after sheet sent for a yes.
     - A photograph in every homepage band.

     The 2026-11-18 lone-star-riverboat revamp is the reference build: its
     `site/tour-board.njk`, `boats-grid.njk` and `photo-wall.njk`.
6. **Pick the menu page settings** (own-menu sites, those with a `menu-cache.json`).
   The board is a component: uncomment the `menuBoard` block in `client.js`
   and set one value per axis (`site-menu.md`, "The menuBoard settings"):
   masthead, the groups (4-6, mapped from the printed menu to 88 section
   names), row style, ground, columns, photo strips (from the site's graded
   gallery photos) and the end band. Pick so the page differs from every
   sibling on at least two axes: write the picks into `client.js`, then run
   `npm run menu:siblings` (it compares your `menuBoard` with every sibling
   repo's on the six axes and exits 1 when one is too close; change picks
   until it passes). Then build and read the `[menu]` warnings. Judge the
   result by eye at 375 and 1440 next to a sibling's board: it must look at
   least as finished as counter-culture's, not just differ.
   Design by hand only the masthead, and only when no built-in one fits
   (`masthead: 'custom'` + `src/_includes/site/menu-masthead.njk`); anything
   else the settings cannot express is a template change, not a site fork.
   Put add-ons and choices in 88 section notes. Leaving `menuBoard` unset
   ships the stock board, which is never acceptable on a new build.
7. **Write `design-notes.md`** at the repo root: tuple first, then direction,
   departures (what and why), the "Menu page" picks (the `menuBoard` values, one per axis), and what
   was left stock on purpose.
8. `npm run build` passes.

## Invariants

`header.njk` always (no plaque, no floating logo box); hero never dimmed
as a frame (a corner shade pool behind the copy is allowed, a scrim across
the frame is not); menu content stays in the iframe;
decorative rasters capped at half their source width; body text over any
texture passes AA; the `.section` / `.container-site` / `.section-head`
system stays the vertical and typographic system. A full-bleed section
aligns to `.container-site` (96rem box, 88rem of text at 2xl) with the
breakout math in signature.md. Approved departures that are written up but
not built (settling hanging logo, corner shade pool, themed wall tiles) are in
signature.md, "Approved departures".

## Record in BUILD.md

- **Decisions:** "tuple and departures: see design-notes.md", plus anything
  that overturned a phase 2 decision and why.
- **Port upstream** for any template bug hit while restructuring.
- **Log:** one line naming the departures.

Screenshots are the next phase's job. Check a departure here only as far as
building it needs (one viewport of the section you are working on), not with
a full-page pass.

Then `Next: /clear, then /4-site-review`.
