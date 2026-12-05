// The 88 menu-subdomain header for a same-look legacy port
// (theme.components.header 'header_legacy'): src/_88/header.njk hands this the
// rendered slot (components/header_legacy.njk: the legacy stylesheets as
// <link>s, the fonts, a small <style>, the header markup, its scripts) and
// gets back a fragment that draws the same header inside 88's shadow root.
//
// What 88 does with the fragment (rg_new app/services/site_header_fragment.rb
// and app/views/menus/_site_header.html.erb): drops <link>, <script> and every
// on*= attribute, refuses anything over 64KB, lifts the first three Google
// Fonts @imports it finds in a <style> into the page head (a shadow root
// ignores @font-face), and puts the rest in a declarative shadow root on a
// sticky host whose height becomes the offset of its own menu bar. No script
// ever runs there. So, from the slot:
//
// - The stylesheets are inlined, cut down to the rules that can match this
//   markup. A legacy sheet is 30-200KB; the header's share is a few KB, and
//   CSS that arrives with the markup cannot flash unstyled or drift from it
//   while 88 caches the fragment.
// - `html` and `:root` rules move to :host and `body` rules to the wrapper,
//   keeping only what inherits (fonts, colour, line-height and the like):
//   nothing else in a shadow root matches either, and the box properties
//   (heights, overflow, padding for a fixed bar) belong to the site's page.
//   A state class on <html>/<body> is the site's script at work; a menu-open
//   one maps to the open state below, the rest never apply here.
// - The bar is out of flow on the site (position: fixed). The wrapper holds
//   --header-height (the slot's own bar height, set for /menus/) and is the
//   containing block of anything fixed inside it, so the host is one bar high
//   and the bar, its phone panel and a hanging logo sit where the site puts
//   them, under the host's sticky top.
// - The phone menu: the site's script toggles `is-open` on the list its
//   button names (aria-controls) and aria-expanded on the button. Here the
//   button opens a manual popover that holds the state, and those selectors
//   also match while it is open. Manual, not auto: an auto popover treats a
//   tap inside the panel as outside and closes it. A dim scrim under the bar
//   closes it too. Escape does not (no script).
// - Dropdowns (an [aria-haspopup] toggle and the list after it, `show` while
//   open) open on hover or focus. Hover is not optional: Safari does not
//   focus a clicked link, so focus alone closes the list before the click on
//   its item lands. The toggle loses its href (on the site it opens the
//   list; here a click would leave the page) and gains tabindex.
// - Google Fonts become @imports at the top, the theme's first and then the
//   slot's in order, so 88 can lift them; past three, the css2 ones fold into
//   one URL. Other hosts' stylesheets (Typekit, Font Awesome) are dropped with
//   a build warning: their @font-face cannot load in a shadow root, so their
//   icon glyphs would draw as boxes.
// - Every state selector is written as a variant with its combinators
//   outside any :is()/:where(): the html minifier's clean-css fuses a
//   descendant space inside parentheses.
//
// Zero dependencies beyond postcss (already the CSS build's), CommonJS.

const fs = require('fs');
const path = require('path');
const postcss = require('postcss');

const SRC = path.resolve(__dirname, '..', 'src');
const MAX_BYTES = 64 * 1024; // SiteHeaderFragment::MAX_BYTES
const MAX_FONT_IMPORTS = 3; // SiteHeaderFragment::MAX_FONT_URLS
const GOOGLE_FONTS = /^https:\/\/fonts\.googleapis\.com\/css2?\?/;

const HOLDER = 'frag-nav';
// The open phone menu, as a prefix to a selector inside the wrapper.
const OPEN = `:where(#${HOLDER}:popover-open)~.frag-body`;
const NAV_OPEN_CLASS = /^\.(?:[\w-]+-)?(?:nav|menu)-open$/;
// The site script's state markers, each matched as a whole token.
const IS_OPEN = /\.is-open(?![\w-])/;
const SHOW = /\.show(?![\w-])/;
const EXPANDED = /\[aria-expanded=(["']?)true\1\]/;

const INHERITED = new Set([
  'color', 'cursor', 'direction', 'hyphens', 'letter-spacing', 'line-height', 'quotes', 'tab-size',
  'visibility', 'white-space', 'word-break', 'word-spacing', 'word-wrap', 'overflow-wrap', 'orphans',
  'widows', 'caret-color', 'accent-color', 'color-scheme', 'image-rendering', 'paint-order',
  'border-collapse', 'border-spacing', 'caption-side', 'empty-cells', 'writing-mode',
  // Not inherited, but `* { box-sizing: inherit }` reads it off the root.
  'box-sizing',
]);
const INHERITED_PREFIX = /^(?:--|font|text-(?:align|indent|transform|shadow|rendering|justify|underline|size-adjust|decoration-skip)|list-style|-webkit-(?:font-smoothing|text-size-adjust|tap-highlight-color|text-stroke|text-fill-color|font-feature)|-moz-(?:osx-)?font-smoothing|-ms-text-size-adjust|-moz-font-feature)/;

const inherits = (prop) => INHERITED.has(prop) || INHERITED_PREFIX.test(prop);
// What a root rule keeps: the inherited properties, and the ground, which on
// the site shows wherever the bar leaves the page uncovered (a transparent
// strip above or below a nav band) and here paints the same strip.
const keepOnRoot = (prop) => inherits(prop) || /^background(?:-color|-image|-repeat|-position|-size)?$/.test(prop);

// A selector split at its top-level combinators: [{ comb, text }], comb ''
// on the first part, ' ' for a descendant, else '>', '+' or '~'.
function splitCompounds(selector) {
  const parts = [];
  let text = '';
  let comb = '';
  let depth = 0;
  let quote = null;
  for (let i = 0; i < selector.length; i++) {
    const c = selector[i];
    if (quote) {
      text += c;
      if (c === '\\') text += selector[++i] || '';
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '\\') { text += c + (selector[++i] || ''); continue; }
    if (c === '"' || c === "'") { quote = c; text += c; continue; }
    if (c === '(' || c === '[') depth++;
    if (c === ')' || c === ']') depth--;
    if (depth === 0 && /[\s>+~]/.test(c)) {
      if (text) { parts.push({ comb, text }); text = ''; comb = ''; }
      if (/\s/.test(c)) { if (!comb) comb = ' '; } else comb = c;
      continue;
    }
    text += c;
  }
  if (text) parts.push({ comb, text });
  return parts;
}

const joinCompounds = (parts) =>
  parts.map((p, i) => (i === 0 ? p.text : (p.comb === ' ' ? ' ' : p.comb) + p.text)).join('');

// The classes, ids, attribute names and element a compound needs the markup
// to have: those outside any (...), so `:not(.x)` and :where(:focus) ask for
// nothing.
function requiredTokens(compound) {
  const tokens = [];
  let flat = '';
  let depth = 0;
  let quote = null;
  for (let i = 0; i < compound.length; i++) {
    const c = compound[i];
    if (quote) { if (c === '\\') i++; else if (c === quote) quote = null; continue; }
    if (c === '"' || c === "'") { quote = c; continue; }
    if (c === '\\') { if (depth === 0) flat += c + (compound[i + 1] || ''); i++; continue; }
    if (c === '[' && depth === 0) {
      const name = /^\s*(?:[\w-]*\|)?([\w-]+)/.exec(compound.slice(i + 1));
      if (name) tokens.push(`attr:${name[1].toLowerCase()}`);
    }
    if (c === '(' || c === '[') { depth++; continue; }
    if (c === ')' || c === ']') { depth--; continue; }
    if (depth === 0) flat += c;
  }
  const tag = /^([a-zA-Z][\w-]*)/.exec(flat);
  if (tag) tokens.push(`tag:${tag[1].toLowerCase()}`);
  for (const m of flat.matchAll(/([.#])((?:\\.|[\w-])+)/g)) {
    tokens.push(`${m[1] === '.' ? 'class' : 'id'}:${m[2].replace(/\\(.)/g, '$1')}`);
  }
  return tokens;
}

// html / :root / body at the head of a selector, mapped into the shadow
// tree. Returns { selector, root } (root: the rule styles :host or the
// wrapper itself) or null when the selector can never match here.
function mapRoot(selector) {
  let parts = splitCompounds(selector);
  if (!parts.length) return null;
  let host = false;
  const head = /^(html|:root)(?![\w-])/i.exec(parts[0].text);
  if (head) {
    const rest = parts[0].text.slice(head[1].length);
    if (rest) return navState(rest, parts.slice(1));
    parts = parts.slice(1);
    if (!parts.length) return { selector: ':host', root: true };
    if (parts[0].comb === '+' || parts[0].comb === '~') return null;
    host = true;
  }
  const body = /^body(?![\w-])/i.exec(parts[0].text);
  if (body) {
    const rest = parts[0].text.slice(4);
    if (rest) return navState(rest, parts.slice(1));
    parts = [{ comb: '', text: '.frag-body' }, ...parts.slice(1)];
    return { selector: joinCompounds(parts), root: parts.length === 1 };
  }
  if (host) parts = [{ comb: '', text: ':host' }, { ...parts[0], comb: ' ' }, ...parts.slice(1)];
  return { selector: joinCompounds(parts), root: false };
}

// `html.page-nav-open .x`: the site's script marks the open phone menu on
// the root. Here that is the popover's open state; any other root state
// (a lightbox, no-js) never happens on 88's page.
function navState(rest, after) {
  if (!NAV_OPEN_CLASS.test(rest) || !after.length || after[0].comb !== ' ') return null;
  return { selector: `${OPEN} ${joinCompounds(after)}`, root: false };
}

// The selectors that stand in for the script's state classes, added beside
// the original (which never matches here: nothing sets the class). Each
// keeps the weight of the token it replaces, and every combinator stays
// outside parentheses: the html minifier's clean-css deletes a descendant
// space inside :is()/:where(), turning `.a .b` into `.a.b`.
//   .is-open on the list         -> the list ([data-frag-nav-list]) while the popover is open
//   [aria-expanded=true]         -> the menu button while open; a dropdown toggle on focus or hover
//   .show on a dropdown list     -> the list after a focused or hovered toggle, or holding focus
function stateVariants(selector) {
  let out = [selector];
  const swap = (pattern, make) => {
    const next = [];
    for (const sel of out) {
      next.push(sel);
      const parts = splitCompounds(sel);
      const at = parts.findIndex((p) => pattern.test(p.text));
      if (at === -1) continue;
      for (const variant of make(parts, at)) next.push(variant);
    }
    out = next;
  };
  const withPart = (parts, at, text, before = '') => {
    const copy = parts.map((p) => ({ ...p }));
    copy[at].text = text;
    if (before) copy[at].text = before + copy[at].text;
    return copy;
  };
  const opened = (parts) => {
    if (parts[0].text === '.frag-body') return joinCompounds([{ comb: '', text: OPEN }, ...parts.slice(1)]);
    if (/^:host$/.test(parts[0].text)) parts = [{ ...parts[1], comb: '' }, ...parts.slice(2)];
    if (parts[0].text.startsWith(':where(#')) return joinCompounds(parts);
    return `${OPEN} ${joinCompounds(parts)}`;
  };
  swap(IS_OPEN, (parts, at) => [opened(withPart(parts, at, parts[at].text.replace(IS_OPEN, '[data-frag-nav-list]')))]);
  swap(EXPANDED, (parts, at) => {
    const text = parts[at].text;
    return [
      opened(withPart(parts, at, text.replace(EXPANDED, `[popovertarget="${HOLDER}"]`))),
      joinCompounds(withPart(parts, at, text.replace(EXPANDED, '[aria-haspopup]:where(:focus)'))),
      joinCompounds(withPart(parts, at, text.replace(EXPANDED, '[aria-haspopup]'), ':where(:hover)>')),
      joinCompounds(withPart(parts, at, text.replace(EXPANDED, '[aria-haspopup]:where(:has(~:focus-within))'))),
    ];
  });
  swap(SHOW, (parts, at) => {
    const text = parts[at].text.replace(SHOW, '');
    const rest = text.startsWith(':') || text === '' ? `*${text}` : text;
    return [
      joinCompounds(withPart(parts, at, rest, '[aria-haspopup]:where(:focus)~')),
      joinCompounds(withPart(parts, at, rest, ':where(:hover)>[aria-haspopup]~')),
      joinCompounds(withPart(parts, at, `${rest}:where(:focus-within)`, '[aria-haspopup]~')),
    ];
  });
  return out;
}

function rebaseUrls(value, base, origin) {
  return value.replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/g, (whole, quote, url) => {
    if (/^(?:data:|https?:|\/\/|#)/i.test(url)) return whole;
    const resolved = new URL(url, `https://site.invalid${base}`);
    return `url(${quote}${origin}${resolved.pathname}${resolved.search}${resolved.hash}${quote})`;
  });
}

function stylesheetPath(href) {
  const clean = href.replace(/[?#].*$/, '');
  const file = path.join(SRC, clean);
  return file.startsWith(SRC + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile() ? file : null;
}

// slotHtml: the rendered components/header_legacy.njk. origin: the site's
// https origin. theme: { fontsUrl, vars } from header.njk: the theme's Google
// Fonts URL, which base.njk loads ahead of the slot on /menus/ (a legacy
// sheet often names a theme family without loading it), and theme-vars.njk
// already moved to :host, for base.njk's page ground and any var() the
// slot's own <style> reads.
function legacyHeaderFragment(slotHtml, origin, theme = {}, options = {}) {
  const themeFontsUrl = theme.fontsUrl;
  const src = options.src || SRC;
  const readSheet = options.readSheet || ((href) => {
    const file = stylesheetPath(href);
    return file ? fs.readFileSync(file, 'utf8') : null;
  });
  origin = String(origin || '').replace(/\/$/, '');
  const warn = options.warn || ((message) => console.warn(`[_88/header] ${message}`));

  // 1. The sheets, in document order, out of the markup.
  const sheets = [];
  let html = String(slotHtml)
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<link\b[^>]*>|<style\b[^>]*>([\s\S]*?)<\/style>/gi, (tag, css) => {
      if (css !== undefined) { sheets.push({ css, base: '/' }); return ''; }
      const rel = /\brel=["']?([^"'\s>]+)/i.exec(tag);
      const href = /\bhref=["']([^"']+)["']/i.exec(tag);
      if (rel && rel[1].toLowerCase() === 'stylesheet' && href) sheets.push({ href: href[1] });
      return '';
    });

  // 2. The phone menu button (the first <button> naming a list) and its list.
  const toggle = /<button\b[^>]*\baria-controls=["']([^"']+)["'][^>]*>/i.exec(html);
  if (toggle) {
    const listId = toggle[1];
    html = html.replace(toggle[0], toggle[0]
      .replace(/\s+aria-expanded=["'][^"']*["']/i, '')
      .replace(/^<button\b/i, `<button popovertarget="${HOLDER}"`));
    html = html.replace(new RegExp(`(<[a-z][\\w-]*\\b[^>]*\\bid=["']${listId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'])`, 'i'),
      '$1 data-frag-nav-list');
  }
  // Dropdown toggles: no href to leave by, focusable, no static aria-expanded.
  html = html.replace(/<a\b[^>]*\baria-haspopup\b[^>]*>/gi, (tag) => {
    let out = tag.replace(/\s+href=["'][^"']*["']/i, '').replace(/\s+aria-expanded=["'][^"']*["']/i, '');
    if (!/\btabindex=/i.test(out)) out = out.replace(/^<a\b/i, '<a tabindex="0"');
    return out;
  });
  // An inline icon sprite keeps only the symbols the header uses.
  const used = new Set([...html.matchAll(/<use\b[^>]*?href=["']#([^"']+)["']/gi)].map((m) => m[1]));
  html = html.replace(/<symbol\b[^>]*\bid=["']([^"']+)["'][\s\S]*?<\/symbol>/gi, (whole, id) => (used.has(id) ? whole : ''));
  // Absolute URLs: the fragment is read on another host.
  html = html
    .replace(/(\s(?:href|src|xlink:href|poster)=["'])\/(?!\/)/gi, `$1${origin}/`)
    .replace(/(\ssrcset=["'])([^"']*)/gi, (whole, attr, set) =>
      attr + set.replace(/(^|,\s*)\/(?!\/)/g, `$1${origin}/`))
    .replace(/url\((["']?)\/(?!\/)/g, `url($1${origin}/`);

  const body = `<div class="frag-body">${html.trim()}</div>`;
  const chrome = toggle
    ? `<div id="${HOLDER}" popover="manual"></div><button type="button" class="frag-scrim" popovertarget="${HOLDER}" popovertargetaction="hide" tabindex="-1" aria-label="Close menu"></button>`
    : '';
  const markup = chrome + body;

  // 3. What the markup can match.
  const present = new Set();
  for (const m of markup.matchAll(/<([a-zA-Z][\w-]*)/g)) present.add(`tag:${m[1].toLowerCase()}`);
  for (const m of markup.matchAll(/\sclass=["']([^"']*)["']/gi)) {
    for (const c of m[1].split(/\s+/)) if (c) present.add(`class:${c}`);
  }
  for (const m of markup.matchAll(/\sid=["']([^"']*)["']/gi)) present.add(`id:${m[1]}`);
  for (const tag of markup.matchAll(/<[a-zA-Z][^>]*>/g)) {
    for (const m of tag[0].matchAll(/\s([a-zA-Z_:][\w:.-]*)(?=[\s=>/])/g)) present.add(`attr:${m[1].toLowerCase()}`);
  }
  const matches = (selector) => splitCompounds(selector).every((p) => requiredTokens(p.text).every((t) => present.has(t)));

  // 4. The sheets: transformed, cut to what matches, fonts lifted.
  const fontImports = [];
  const otherHosts = [];
  const roots = [];
  const addImport = (url) => {
    if (GOOGLE_FONTS.test(url)) { if (!fontImports.includes(url)) fontImports.push(url); } else otherHosts.push(url);
  };
  if (themeFontsUrl) addImport(themeFontsUrl);
  for (const sheet of sheets) {
    if (sheet.href && /^(?:https?:)?\/\//i.test(sheet.href)) { addImport(sheet.href.replace(/^\/\//, 'https://')); continue; }
    const css = sheet.css !== undefined ? sheet.css : readSheet(sheet.href, src);
    if (css === null) { warn(`stylesheet not found under src/: ${sheet.href}`); continue; }
    const base = sheet.href ? sheet.href.replace(/[?#].*$/, '') : sheet.base;
    let root;
    try {
      root = postcss.parse(css, { from: undefined });
    } catch (error) {
      warn(`could not parse ${sheet.href || 'an inline <style>'}: ${error.message}`);
      continue;
    }
    root.walkAtRules((rule) => {
      const name = rule.name.toLowerCase();
      if (name === 'import') {
        const url = /^(?:url\()?\s*["']?([^"')\s]+)/i.exec(rule.params);
        if (url) addImport(url[1].startsWith('//') ? `https:${url[1]}` : url[1]);
        rule.remove();
      } else if (name === 'charset') {
        rule.remove();
      }
    });
    root.walkRules((rule) => {
      if (rule.parent && rule.parent.type === 'atrule' && /keyframes$/i.test(rule.parent.name)) return;
      const rootSelectors = [];
      const kept = [];
      for (const original of rule.selectors) {
        const mapped = mapRoot(original.trim());
        if (!mapped) continue;
        if (mapped.root) {
          if (matches(mapped.selector)) rootSelectors.push(mapped.selector);
          continue;
        }
        for (const selector of stateVariants(mapped.selector)) {
          if (matches(selector) && !kept.includes(selector)) kept.push(selector);
        }
      }
      if (rootSelectors.length) {
        const inheritedOnly = rule.clone({ selectors: rootSelectors });
        inheritedOnly.walkDecls((decl) => { if (!keepOnRoot(decl.prop.toLowerCase())) decl.remove(); });
        if (inheritedOnly.nodes.length) rule.before(inheritedOnly);
      }
      if (kept.length) rule.selectors = kept;
      else rule.remove();
    });
    root.walkDecls((decl) => {
      if (/url\(/i.test(decl.value)) decl.value = rebaseUrls(decl.value, base, origin);
    });
    roots.push(root);
  }

  // Keyframes and font faces only when a kept rule names them.
  const animations = new Set();
  const families = new Set();
  for (const root of roots) {
    root.walkDecls((decl) => {
      if (decl.parent.type === 'atrule') return; // a @font-face naming itself
      const prop = decl.prop.toLowerCase();
      if (prop === 'animation' || prop === 'animation-name') {
        for (const word of decl.value.split(/[\s,]+/)) animations.add(word);
      } else if (prop === 'font-family' || prop === 'font') {
        for (const name of decl.value.split(',')) families.add(name.trim().replace(/^["']|["']$/g, '').toLowerCase());
      }
    });
  }
  for (const root of roots) {
    root.walkAtRules((rule) => {
      const name = rule.name.toLowerCase();
      if (/keyframes$/.test(name) && !animations.has(rule.params.trim())) rule.remove();
      if (name === 'font-face') {
        let family = '';
        rule.walkDecls(/^font-family$/i, (decl) => { family = decl.value.trim().replace(/^["']|["']$/g, '').toLowerCase(); });
        if (!families.has(family)) rule.remove();
      }
    });
    // Emptied @media / @supports blocks, innermost first.
    let removed = true;
    while (removed) {
      removed = false;
      root.walkAtRules((rule) => {
        if (rule.nodes && rule.nodes.length === 0 && !/^font-face$/i.test(rule.name)) { rule.remove(); removed = true; }
      });
    }
    root.walkComments((comment) => comment.remove());
  }

  if (fontImports.length > MAX_FONT_IMPORTS) {
    // css2 takes any number of family= params in one URL: fold the css2
    // stylesheets into one, keeping each family spec once, in order.
    const css2 = fontImports.filter((url) => url.startsWith('https://fonts.googleapis.com/css2?'));
    if (css2.length > 1) {
      const params = [];
      for (const url of css2) {
        for (const param of url.slice(url.indexOf('?') + 1).split('&')) {
          if (param.startsWith('family=') && !params.includes(param)) params.push(param);
        }
      }
      const merged = `https://fonts.googleapis.com/css2?${params.join('&')}&display=swap`;
      const first = fontImports.indexOf(css2[0]);
      const rest = fontImports.filter((url) => !css2.includes(url));
      fontImports.length = 0;
      fontImports.push(...rest.slice(0, first), merged, ...rest.slice(first));
    }
  }
  if (fontImports.length > MAX_FONT_IMPORTS) {
    warn(`${fontImports.length} Google Fonts stylesheets; 88 loads the first ${MAX_FONT_IMPORTS}, so these never reach the header: ${fontImports.slice(MAX_FONT_IMPORTS).join(' ')}`);
  }
  if (otherHosts.length) {
    warn(`not carried (a shadow root cannot load their fonts): ${[...new Set(otherHosts)].join(' ')}`);
  }

  const css = [
    ...fontImports.map((url) => `@import url(${JSON.stringify(url)});`),
    ...roots.map((root) => root.toString().trim()).filter(Boolean),
    // The ground /menus/ paints behind the bar (menus.njk's band, the template's
    // secondary-700). After the legacy rules: a port's own `body{background}` is
    // carried onto .frag-body and would otherwise show as white strips around it.
    '.frag-body { background-color: var(--c-secondary-700, #0a1123); }',
    // The fragment's own frame: a block host, a wrapper one bar high that
    // fixed descendants are placed in, the state holder and the scrim.
    ':host { display: block; }',
    '.frag-body { position: relative; z-index: 1; min-height: var(--header-height, 0px); transform: translateZ(0); }',
    `#${HOLDER} { display: none !important; }`,
    '.frag-scrim { display: none; position: fixed; inset: 0; z-index: 0; margin: 0; padding: 0; border: 0;',
    '  background: rgb(0 0 0 / 0.5); cursor: default; -webkit-tap-highlight-color: transparent; }',
    `#${HOLDER}:popover-open~.frag-scrim { display: block; }`,
  ].join('\n');

  const fragment = `<style>\n${css}\n</style>\n${theme.vars ? `${String(theme.vars).trim()}\n` : ''}${markup}`;
  if (Buffer.byteLength(fragment) > MAX_BYTES) {
    warn(`the header fragment is ${Buffer.byteLength(fragment)} bytes before minifying; 88 refuses one over ${MAX_BYTES}`);
  }
  return fragment;
}

module.exports = legacyHeaderFragment;
module.exports.splitCompounds = splitCompounds;
module.exports.mapRoot = mapRoot;
module.exports.requiredTokens = requiredTokens;
