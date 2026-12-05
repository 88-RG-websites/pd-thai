#!/usr/bin/env node
// npm run menu:parity -- <feed.json> <dist/menus/index.html>
// Proves the built /menus/ page draws the feed it was built from: every section
// (name, note) and every item (name, price as the page prints it, description,
// the feed's own photo when it has one), in the feed's order, nothing extra.
// Schedule names are not drawn by this design, so they are not compared. It also fails on any feed value this design
// does not draw yet (sizes, market price, modifiers, diets, specials, PDF menus),
// so a menu that starts using one is noticed instead of silently left out.
// Exit 0 clean, 1 with every difference listed.
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { PHOTO_PATH, photoFile, priceText, loadOverlay } = require('../lib/site-menu.js');
const overlay = loadOverlay();

const [feedPath, htmlPath] = process.argv.slice(2);
if (!feedPath || !htmlPath) {
  console.error('usage: node scripts/menu-parity.mjs <feed.json> <dist/menus/index.html>');
  process.exit(1);
}
const feed = JSON.parse(fs.readFileSync(feedPath, 'utf8'));
const html = fs.readFileSync(htmlPath, 'utf8');

const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const text = (s) => (s || '')
  .replace(/<[^>]+>/g, '')
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&([a-z]+);/gi, (whole, n) => named[n] ?? whole)
  .replace(/\s+/g, ' ')
  .trim();
// A field by its data-88-field mark (the same marks 88.js patches), so a class
// rename in the design can't fool the check.
const field = (chunk, name) => {
  const m = chunk.match(new RegExp(`data-88-field="${name}"[^>]*>([\\s\\S]*?)</(?:p|h2|h3|span)>`));
  return m ? text(m[1]) : null;
};

// What the page draws, keyed by feed id, in page order. Only the board itself:
// the <template>s 88.js clones carry no ids.
const board = html.slice(html.indexOf('data-88-menu'));
const pageItems = [];
for (const chunk of board.split('data-88-item="').slice(1)) {
  const id = Number(chunk.match(/^(\d+)"/)[1]);
  const li = chunk.slice(0, chunk.indexOf('</li>'));
  const photo = (li.match(/<img data-88-field="image"[^>]*?\ssrc="([^"?]+)/) || [])[1] || null;
  pageItems.push({ id, photo, name: field(li, 'name'), price: field(li, 'price'), desc: field(li, 'description') });
}
const pageSections = new Map();
for (const chunk of board.split('data-88-section="').slice(1)) {
  const id = Number(chunk.match(/^(\d+)"/)[1]);
  const head = chunk.slice(0, chunk.indexOf('</div>'));
  pageSections.set(id, { name: field(head, 'name'), note: field(head, 'description') });
}

const problems = [];
const expectItems = [];
const same = (what, want, got) => {
  if ((want || null) !== (got || null)) problems.push(`${what}: feed ${JSON.stringify(want || null)}, page ${JSON.stringify(got || null)}`);
};
for (const schedule of feed.schedules) {
  if (schedule.files && schedule.files.length) problems.push(`schedule "${schedule.name}" shows an uploaded file; not drawn`);
  for (const section of schedule.sections) {
    const page = pageSections.get(section.id);
    if (!page) problems.push(`section "${section.name}" (${section.id}) is not on the page`);
    else {
      same(`section ${section.id} name`, section.name, page.name);
      same(`section ${section.id} note`, section.description, page.note);
    }
    for (const item of section.items) {
      expectItems.push(item.id);
      const page = pageItems.find((p) => p.id === item.id);
      const label = `"${item.name}" (${item.id})`;
      if (!page) { problems.push(`${label} is not on the page`); continue; }
      same(`${label} name`, item.name, page.name);
      same(`${label} description`, item.description, page.desc);
      const price = overlay.showPrices ? priceText(item) || null : null;
      same(`${label} price`, price, page.price);
      const file = photoFile(item);
      if (file && !(page.photo || '').endsWith(`${PHOTO_PATH}${file}`)) {
        problems.push(`${label} photo: feed ${PHOTO_PATH}${file}, page ${JSON.stringify(page.photo)}`);
      }
      if (item.modifier_group_ids.length) problems.push(`${label} has modifiers; not drawn`);
      if (Object.values(item.diets).some(Boolean)) problems.push(`${label} has diet flags; not drawn`);
      if (item.house_special || item.special_days.length) problems.push(`${label} is a special; not drawn`);
    }
  }
}
const pageOrder = pageItems.map((p) => p.id);
for (const id of pageOrder) if (!expectItems.includes(id)) problems.push(`page item ${id} is not in the feed`);
const commonOrder = (a, b) => a.filter((id) => b.includes(id)).join();
if (commonOrder(expectItems, pageOrder) !== commonOrder(pageOrder, expectItems)) problems.push('items are not in the feed order');

if (problems.length) {
  console.log(`menu parity: ${problems.length} difference(s)`);
  for (const p of problems) console.log(`  - ${p}`);
  process.exit(1);
}
console.log(`menu parity: clean (${pageSections.size} sections, ${pageItems.length} items match the feed)`);
