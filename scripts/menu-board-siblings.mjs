#!/usr/bin/env node
// Run from a client repo (npm run menu:siblings): does this site's `menuBoard` picks differ from every
// sibling's on at least 2 axes? Siblings are the other client repos beside this one that carry an
// uncommented `menuBoard` block in src/_data/client.js. Phase 3 runs it to pick; phase 4 fails a repeat.
// Exit 0 = fine (or no picks/siblings to compare), 1 = too close to a sibling.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const AXES = ['masthead', 'grouping', 'rowStyle', 'ground', 'photos', 'columns'];

// The block's text, braces balanced, from the first uncommented `menuBoard:` line; null when there is none.
function block(text) {
  const m = /^\s*menuBoard\s*:\s*\{/m.exec(text);
  if (!m) return null;
  let depth = 0;
  for (let i = m.index + m[0].length - 1; i < text.length; i += 1) {
    if (text[i] === '{') depth += 1;
    else if (text[i] === '}' && --depth === 0) return text.slice(m.index, i + 1);
  }
  return null;
}

// One value per axis, defaults as in lib/menu-board.js.
export function picksOf(text) {
  const b = block(text);
  if (!b) return null;
  const word = (key, fallback) => {
    const m = new RegExp(`(?:^|[\\s{,])${key}\\s*:\\s*['"]?([\\w-]+)`).exec(b);
    return m ? m[1] : fallback;
  };
  const hasGroups = /\bgroups['"]?\s*:\s*\[\s*[{\n]/.test(b) && /\bsections['"]?\s*:/.test(b);
  return {
    masthead: word('masthead', 'plain'),
    grouping: hasGroups ? 'groups' : 'none',
    rowStyle: word('rowStyle', 'leader'),
    ground: word('ground', 'alternate'),
    photos: word('photoStyle', /\bphotos['"]?\s*:\s*\[\s*\{/.test(b) ? 'strips' : 'none'),
    columns: word('columns', '2'),
  };
}

export const differingAxes = (a, b) => AXES.filter((axis) => a[axis] !== b[axis]);

function main() {
  const here = process.cwd();
  const own = path.join(here, 'src', '_data', 'client.js');
  const mine = fs.existsSync(own) ? picksOf(fs.readFileSync(own, 'utf8')) : null;
  if (!mine) {
    console.log('menu:siblings: no uncommented menuBoard block in src/_data/client.js; nothing to compare.');
    return 0;
  }
  console.log(`this site: ${AXES.map((a) => `${a}=${mine[a]}`).join(', ')}`);
  const root = path.dirname(here);
  let bad = 0;
  let compared = 0;
  for (const name of fs.readdirSync(root).sort()) {
    const dir = path.join(root, name);
    if (path.resolve(dir) === path.resolve(here)) continue;
    const file = path.join(dir, 'src', '_data', 'client.js');
    if (!fs.existsSync(file)) continue;
    const theirs = picksOf(fs.readFileSync(file, 'utf8'));
    if (!theirs) continue;
    compared += 1;
    const diff = differingAxes(mine, theirs);
    const ok = diff.length >= 2;
    if (!ok) bad += 1;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: differs on ${diff.length} (${diff.join(', ') || 'none'})`);
  }
  console.log(compared ? `${compared} sibling(s) compared, ${bad} too close (need 2+ differing axes each).` : 'no sibling has a menuBoard block yet; nothing to compare.');
  return bad ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main());
