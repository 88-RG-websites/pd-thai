// Fetching the 88 site menu feed and its photos, for menu-refresh.mjs (refreshes
// the committed cache).
// The build itself never fetches: src/_data/menu.js reads files only.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { itemsOf, photoFile, feedSource } = require('../lib/site-menu.js');
const client = require('../src/_data/client.js');

// The feed URL: feedSource() (EIGHTY_EIGHT_ORIGIN / EIGHTY_EIGHT_ID for staging;
// MENU_FEED_URL for a local 88: http://localhost:3000/restaurants/<id>/api/menu?pp=skip,
// since dev's rack-mini-profiler otherwise rewrites the cache headers).
export const feedUrl = () => feedSource(client.id).url;

// The response body text. Throws on anything but 200.
export async function fetchFeed(url) {
  const res = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'site-menu-refresh' }, redirect: 'follow' });
  if (res.status !== 200) throw new Error(`GET ${url}: HTTP ${res.status}`);
  return { body: await res.text() };
}

// Downloads each item photo the feed names into dir, once per digest. Returns the
// files the feed names, so the caller can see what is there.
export async function downloadPhotos(feed, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const files = [];
  for (const item of itemsOf(feed)) {
    const file = photoFile(item);
    if (!file) continue;
    files.push(file);
    const to = path.join(dir, file);
    if (fs.existsSync(to)) continue;
    const res = await fetch(item.image.url, { redirect: 'follow' });
    if (res.status !== 200) throw new Error(`photo for "${item.name}": HTTP ${res.status}`);
    const data = Buffer.from(await res.arrayBuffer());
    if (crypto.createHash('md5').update(data).digest('hex') !== item.image.digest) {
      throw new Error(`photo for "${item.name}" does not match its digest`);
    }
    fs.writeFileSync(`${to}.part`, data);
    fs.renameSync(`${to}.part`, to);
  }
  return files;
}
