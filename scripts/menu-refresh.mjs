#!/usr/bin/env node
// npm run menu:refresh — fetch the 88 menu feed into menu-cache.json (the committed
// last good feed a plain build uses) and its photos into .menu-images/ (untracked).
// Refuses a feed the site can't use (wrong schema or domain, no items), so the
// cache only ever holds a menu that can be drawn. Commit menu-cache.json after.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { feedUrl, fetchFeed, downloadPhotos } from './menu-feed.mjs';

const require = createRequire(import.meta.url);
const { feedProblem, itemsOf, imageDir } = require('../lib/site-menu.js');
const client = require('../src/_data/client.js');

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const url = feedUrl();
const { body } = await fetchFeed(url);
const feed = JSON.parse(body);
const problem = feedProblem(feed, client.domain);
if (problem) {
  console.error(`menu:refresh: ${url} is not a usable menu (${problem}); menu-cache.json left as it was`);
  process.exit(1);
}
const files = await downloadPhotos(feed, imageDir());
fs.writeFileSync(path.join(root, 'menu-cache.json'), body);
console.log(`menu:refresh: ${itemsOf(feed).length} items, ${files.length} photos from ${url}`);
