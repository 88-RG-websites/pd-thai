#!/usr/bin/env node
// Fails when the header nav lists the homepage's own sections in a different
// order than the homepage shows them (owner 2026-12-04: the nav follows the
// story order of the page).
//
//   node scripts/check-nav-order.mjs [dist]        (default dist)
//
// Reads dist/index.html only. A nav link is placed on the page when it points
// at a section on the homepage: `#id` / `/prefix/#id`, or the menus page
// (`.../menus/`), which stands for the `menus` section. Every other link (the
// gallery page, a reservation widget, an absolute menu subdomain, a tel:) is
// a page of its own with no position on the homepage, so it may sit anywhere.
// CTA buttons (`rounded-btn`) are not nav items. A link to an anchor the page
// does not have is not this check's business (site-check covers dead anchors).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Section ids in document order: every `<section id>`, plus the few homepage
// bands that are not a <section> element but are linked by id.
export function homeSections(html) {
  const out = [];
  const re = /<(?:section|div|article)\b[^>]*?\sid="([A-Za-z][\w-]*)"/g;
  for (let m; (m = re.exec(html)); ) if (!out.includes(m[1])) out.push(m[1]);
  return out;
}

// Header nav items in document order, as { href }. The desktop bar comes first
// in the markup and the mobile drawer repeats it, so keep the first sighting.
export function navLinks(html) {
  const header = html.match(/<header\b[^>]*id="main-header"[\s\S]*?<\/header>/);
  const scope = header ? header[0] : html;
  const out = [];
  const re = /<a\b([^>]*)>/g;
  for (let m; (m = re.exec(scope)); ) {
    const attrs = m[1];
    if (!/\bnav-link\b/.test(attrs) || /\brounded-btn\b/.test(attrs)) continue;
    const href = (attrs.match(/\shref="([^"]*)"/) || [])[1];
    if (href && !out.some((o) => o.href === href)) out.push({ href });
  }
  return out;
}

// The homepage section a nav href points at, or null when it has none.
export function sectionOf(href, sections) {
  const hash = href.match(/^(?:[^#]*)#([\w-]+)$/);
  if (hash && !/^https?:/i.test(href)) return sections.includes(hash[1]) ? hash[1] : null;
  if (/^https?:|^\/\/|^(mailto|tel):/i.test(href)) return null;
  if (/\/menus\/?$/.test(href.split(/[?#]/)[0]) && sections.includes('menus')) return 'menus';
  return null;
}

// Returns [] when the order holds, else one message per out-of-order link.
export function checkNavOrder(html) {
  const sections = homeSections(html);
  const placed = navLinks(html)
    .map((l) => ({ href: l.href, id: sectionOf(l.href, sections) }))
    .filter((l) => l.id);
  const problems = [];
  let last = -1;
  let lastId = '';
  for (const l of placed) {
    const pos = sections.indexOf(l.id);
    if (pos < last) problems.push(`nav lists "${l.href}" after "#${lastId}", but the homepage shows #${l.id} before #${lastId}`);
    else { last = pos; lastId = l.id; }
  }
  if (problems.length) {
    const want = [...placed].sort((a, b) => sections.indexOf(a.id) - sections.indexOf(b.id)).map((l) => l.id);
    problems.push(`homepage order for the linked sections: ${want.join(' → ')} (reorder client.nav, or move the section)`);
  }
  return problems;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dist = process.argv[2] || 'dist';
  const file = path.join(dist, 'index.html');
  if (!fs.existsSync(file)) {
    console.error(`check-nav-order: ${file} not found (build first)`);
    process.exit(2);
  }
  const problems = checkNavOrder(fs.readFileSync(file, 'utf8'));
  if (problems.length) {
    problems.forEach((p) => console.error(`check-nav-order: ${p}`));
    process.exit(1);
  }
  console.log('check-nav-order: nav follows the homepage section order — OK');
}
