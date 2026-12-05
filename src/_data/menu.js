// The menu /menus/ draws itself, from 88's site menu feed, in this site's design
// (src/_includes/site/menu-board.njk). site-menu.md has the whole contract.
//
// A build never touches the network and never writes a tracked file:
//   - MENU_FEED_FILE set (a one-off build from a fetched feed): that feed, which
//     must be usable, or the build fails.
//   - otherwise menu-cache.json at the repo root, the committed last good feed
//     (refresh it with `npm run menu:refresh`).
//   - neither exists: null, and /menus/ keeps the 88 iframe (or the menu cards
//     with no client.id). A site opts in by committing a menu-cache.json.
// Feed photos are used when the file is in MENU_IMAGE_DIR (default .menu-images/,
// untracked); otherwise the dish keeps its site photo from menuOverlay.js.
// The built page is a snapshot: in the browser 88.js brings it up to date from the
// live feed, or leaves it as built when the feed is unusable.
const fs = require('fs');
const path = require('path');
const client = require('./client.js');
const { feedProblem, toMenu, loadOverlay, imageDir } = require('../../lib/site-menu.js');
const { resolveBoard } = require('../../lib/menu-board.js');

const root = path.join(__dirname, '..', '..');

// `menu.last` is the most recent result, for .eleventy.js's photo copy (one evaluation per build).
function menu() {
  menu.last = null;
  const file = process.env.MENU_FEED_FILE || path.join(root, 'menu-cache.json');
  if (!fs.existsSync(file)) return null;
  const feed = JSON.parse(fs.readFileSync(file, 'utf8'));
  const problem = feedProblem(feed, client.domain);
  if (problem) throw new Error(`[menu] ${file} is not a usable menu: ${problem}`);

  const warn = (message) => console.warn(`[menu] ${message}`);
  menu.last = toMenu(feed, loadOverlay(), { imageDir: imageDir(), warn });
  // The configurable board (client.menuBoard, lib/menu-board.js); null with no settings = the stock board.
  let galleryDims = {};
  try {
    galleryDims = require('./galleryDims.json');
  } catch (e) {
    /* no gallery data: a board photo given as { n } is dropped with a warning */
  }
  menu.last.board = resolveBoard(client.menuBoard, menu.last, { galleryDims, warn });
  return menu.last;
}

module.exports = menu;
