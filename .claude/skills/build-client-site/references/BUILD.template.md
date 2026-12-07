# Build: <Business Name> (<site_name>)

Source: <url> · 88 id: <id or "unknown"> · Socials: <urls or "none">
Type: <businessType> · Repo: <github url or "local only: reason">
Preview: https://preview.88restaurants.com/<site_name>/

## Status

| Phase | State | Commit | Note |
| --- | --- | --- | --- |
| 1-site-setup | — | | |
| 2-site-build | — | | |
| 3-site-signature | — | | |
| 4-site-review | — | | |
| 5-site-ship | — | | |

**Next:** `/2-site-build`

## Brief

> <the user's own words for this build, verbatim: colour/font instructions,
> things to keep, things to avoid>

## Decisions

<!-- what + why, one bullet each. Later phases hold these unless a finding forces a change. -->

## Open questions

<!-- - [ ] BLOCKING for <phase>: <question> (<source that raised it>)
     - [ ] Non-blocking: <question> -->

## Follow-ups

<!-- anything the human has to do; this list becomes the report's follow-ups -->
- Confirm the four form slugs (`client.forms` still holds the template placeholders)
- Google Analytics off (`client.analytics.ga4` is empty)

## v2-kit checklist

<!-- The template ships the kit as defaults. Tick each, or write why not. -->
- [ ] Defaults kept: `heroBar` off (address, grouped hours, phone and socials live in the About card), `carousel` off, `visit` off, `homeWall` wall chosen (`mosaic` / `strip` / `bento`) and different from siblings
- [ ] `scripts/optimize-gallery.sh` run; `src/_data/galleryDims.json` and the `gN-r.webp` tiles committed
- [ ] `client.homeWall` curated (9, tile order); the gallery button is `hwall-foot`, floating over the bottom of the wall, centred at every width
- [ ] Every `heroImages[]` entry has `width`, `height`, `alt` and `focus`; `heroDelay` left at 5000 unless there is a reason; a hero film is `client.heroVideo` (never a separate reel section) with `heroText` set
- [ ] Every `galleryImages[]` entry has `kind` and `focus`; About `layout` and `theme.style.galleryLayout` picked against siblings
- [ ] Reviews `min_rating: 5` (or off: fewer than three 5-star text reviews); FAQ is the last section before the footer
- [ ] Every photo triaged and every `fix` refined (photo map above)
- [ ] `hours.groups` read correctly on the About card, footer and contact (typed `hours.groups` only if the derived labels are wrong)
- [ ] Logo fits the fixed-height bar (`--header-height − 4px`; the oversized hero logo shrinks on scroll); header-height table clean at 375/768/1024/1280/1440, link group centred scrolled and not
- [ ] Ground sequence re-derived after any reorder (`template-map.md`); `galleryTone` set if the wall touches the footer
- [ ] Review run in the built-in browser, never Playwright, every page at 375/768/1024/1280/1440: x-scroll sweep (320–1920 incl. 640–1100), orphans, 320x568 reveal sweep, wall button, contact columns flush, About one font, social icons, embed frames; `site-check --strict` clean

## Port upstream

<!-- template bugs fixed in this repo: file, one-line reason. "none" if none. -->

## Photo retouch

<!-- graded / left alone / auto-reverted and why, or "skipped: no ImageMagick" -->

### Photo map

<!-- One row per USED photo. Refinement is required: every triage `fix` (low-res, soft, dark, cast, noisy) goes through client-media / restaurant-photos / retouch-photos before use; 4-site-review fails a used `fix` photo that is not marked refined. -->

| File | kind | focus | Triage | Refined |
| --- | --- | --- | --- | --- |
| gallery-1.webp | food | 50% 40% | use | none needed |

## 88 admin style values (proposed, not written)

<!-- Written by 2-site-build, applied only after the owner's yes in chat. Forms + widget "More options": Button corners / Field corners = theme radius (Sharp preset for square sites), Borders colour, Font "Match my site". Order footer: Font ("Match my site", or Google font = the display face), Look › Corners. -->

## Log

<!-- one line per phase, newest last -->
