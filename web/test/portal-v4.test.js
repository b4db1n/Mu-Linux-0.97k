'use strict';

// Portal v4 invariants: real 0.97.57 tips, Asia/Baku GMT+4 clock and
// Weekend 100x window, theme tokens, and the required home/nav content.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');
const portal = require('../lib/portal-v4');

const WEB = path.join(__dirname, '..');
const read = (...parts) => fs.readFileSync(path.join(WEB, ...parts), 'utf8');

test('bakuClock renders Asia/Baku (GMT+4) in 24-hour time', () => {
  assert.equal(portal.bakuClock(new Date('2026-12-28T00:00:00Z')), '04:00:00');
  assert.equal(portal.bakuClock(new Date('2026-12-28T20:05:09Z')), '00:05:09');
  assert.equal(portal.bakuClock(new Date('not-a-date')), portal.bakuClock(new Date()));
});

test('formatCountdown keeps HH:MM:SS and adds days when needed', () => {
  assert.equal(portal.formatCountdown(0), '00:00:00');
  assert.equal(portal.formatCountdown(3661), '01:01:01');
  assert.equal(portal.formatCountdown(86400), '1d 00:00:00');
  assert.equal(portal.formatCountdown(90061), '1d 01:01:01');
  assert.equal(portal.formatCountdown(-5), '00:00:00');
});

test('Weekend 100x runs Friday 00:00 to Monday 00:00 Asia/Baku', () => {
  // Thursday 23:59:59 Baku -> starts in one second.
  let state = portal.weekendState(new Date('2026-12-24T19:59:59Z'));
  assert.equal(state.active, false);
  assert.equal(state.remainingSeconds, 1);
  assert.equal(state.remainingLabel, '00:00:01');
  assert.equal(state.stateLabel, 'STARTS IN');
  assert.equal(state.targetAt, '2026-12-24T20:00:00.000Z');

  // Friday 00:00 Baku -> active for 72 hours until Monday.
  state = portal.weekendState(new Date('2026-12-24T20:00:00Z'));
  assert.equal(state.active, true);
  assert.equal(state.remainingSeconds, 3 * 86400);
  assert.equal(state.remainingLabel, '3d 00:00:00');
  assert.equal(state.stateLabel, 'ACTIVE · ENDS IN');
  assert.equal(state.targetAt, '2026-12-27T20:00:00.000Z');

  // Sunday 23:59:59 Baku -> one second left.
  state = portal.weekendState(new Date('2026-12-27T19:59:59Z'));
  assert.equal(state.active, true);
  assert.equal(state.remainingSeconds, 1);

  // Monday 00:00 Baku -> inactive, next start is Friday.
  state = portal.weekendState(new Date('2026-12-27T20:00:00Z'));
  assert.equal(state.active, false);
  assert.equal(state.remainingSeconds, 4 * 86400);
  assert.equal(state.remainingLabel, '4d 00:00:00');
  assert.equal(state.targetAt, '2026-12-31T20:00:00.000Z');

  // New Year week: Thursday 01:00 Baku -> Friday starts in 23 hours.
  state = portal.weekendState(new Date('2026-12-30T21:00:00Z'));
  assert.equal(state.active, false);
  assert.equal(state.remainingSeconds, 23 * 3600);
  assert.equal(state.targetAt, '2026-12-31T20:00:00.000Z');
});

test('LIVE_RATES matches the applied Common.dat / Command.dat values', () => {
  assert.deepEqual(portal.LIVE_RATES, {
    baseExp: 75,
    weekendExp: 100,
    itemDropRate: 65,
    moneyAmountDropRate: 5000,
    zenMultiplier: 50,
    maxLevel: 400,
    resetLevel: 350,
    resetCostZen: 5000000,
    resetLimit: 20,
    resetPoints: { DW: 300, DK: 350, FE: 350, MG: 400 },
    weekendWindow: 'Fri 00:00 - Mon 00:00 GMT+4'
  });
});

test('player search helpers trim input and escape LIKE wildcards', () => {
  assert.equal(portal.normalizePlayerQuery('  xXMuXx '), 'xXMuXx');
  assert.equal(portal.normalizePlayerQuery('a'.repeat(40)).length, 20);
  assert.equal(portal.normalizePlayerQuery(null), '');
  assert.equal(portal.escapeLike('a%b_c\\d'), 'a\\%b\\_c\\\\d');
});

test('did-you-know tips carry only real 0.97.57 facts', () => {
  const tips = portal.PORTAL_TIPS.join(' ');
  assert.match(tips, /Lv\. 350/);
  assert.match(tips, /5,000,000 Zen/);
  assert.match(tips, /20 resets/);
  assert.match(tips, /F9/);
  assert.match(tips, /MU Helper/);
  assert.match(tips, /5 stat points per level/);
  assert.match(tips, /Magic Gladiators earn 7/);
  assert.match(tips, /Weekend 100x/);
  assert.match(tips, /75x to 100x/);
  assert.match(tips, /Asia\/Baku \(GMT\+4\)/);
  assert.match(tips, /ItemDropRate=65/);
  assert.match(tips, /50x base/);
});

test('theme tokens define the Portal v4 palette and fonts', () => {
  const tokens = read('public', 'themes', 'muazzam', 'tokens.css');
  for (const value of ['#090a0d', '#111318', '#8f6f35', '#d9b466', '#e8dec8', '#9e9585', '#3fa9ff', '#48d17c']) {
    assert.ok(tokens.includes(value), 'missing token ' + value);
  }
  assert.match(tokens, /font-family: 'Cinzel'/);
  assert.match(tokens, /font-family: 'Noto Sans'/);
  const head = read('views', 'partials', 'site_head.ejs');
  assert.ok(head.indexOf('/themes/muazzam/tokens.css') < head.indexOf('/css/muazzam-portal.css'), 'tokens load before portal CSS');
  for (const art of ['hero-classic.webp', 'card-news.webp', 'card-guides.webp', 'card-downloads.webp', 'card-community.webp', 'card-support.webp']) {
    assert.ok(fs.existsSync(path.join(WEB, 'public', 'themes', 'muazzam', 'art', art)), 'missing art slot ' + art);
  }
  assert.ok(head.includes('/themes/muazzam/art/hero-classic.webp'), 'preloads Portal v4 hero slot');
});

test('Portal v4 home exposes the required sections and clean empty states', () => {
  const home = read('views', 'home_portal.ejs');
  for (const text of [
    'MUAZZAM CLASSIC',
    '0.97.57 Vanilla+ • 75x EXP (100x Weekend) • 350 Reset • No Pay-to-Win',
    'PLAY IN BROWSER', 'DOWNLOAD', 'REGISTER', 'STARTER GUIDE', 'RATES &amp; RULES', 'SEARCH PLAYER',
    'SERVER STATUS', 'EVENTS', 'Weekend 100x',
    'NEWS', 'DOWNLOADS', 'COMMUNITY', 'SUPPORT',
    'LATEST NEWS', 'PLAY NOW', 'ONLINE', 'SERVER TIME (GMT+4)', 'TOP 5 PLAYERS',
    'DID YOU KNOW?', 'No characters yet', 'No news yet',
    'Fri 00:00 - Mon 00:00 GMT+4', '/themes/muazzam/art/hero-classic.webp',
    '/themes/muazzam/art/card-news.webp', '/themes/muazzam/art/card-guides.webp',
    '/themes/muazzam/art/card-downloads.webp', '/themes/muazzam/art/card-community.webp',
    '/themes/muazzam/art/card-support.webp', "const portalGuideUrl = '/guides';", 'href="/guides#rates"',
    'href="/players/search"'
  ]) {
    assert.ok(home.includes(text), 'home_portal.ejs missing: ' + text);
  }
  assert.ok(home.includes('https://discord.gg/ndh9aMhT9a'));
  assert.ok(!home.includes('REPLACE-WITH-MUAZZAM-INVITE'));
  assert.match(home, /^<%- include\('partials\/site_head'/, 'home_portal opens the full page head');
  assert.match(home, /include\('partials\/site_footer'\)/, 'home_portal closes the page footer');
  assert.ok(!home.includes('TCP 44405'), 'do not expose internal ports');
  const footer = read('views', 'partials', 'portal_footer.ejs');
  assert.ok(!footer.includes('44405') && !footer.includes('55901'), 'footer hides internal ports');
});

test('Portal top bar keeps concise links, the Discord invite and conditional PLAY', () => {
  const header = read('views', 'partials', 'portal_header.ejs');
  for (const text of ['NEWS', 'GUIDES', 'RANKINGS', 'DOWNLOAD', 'DISCORD', 'SUPPORT', 'CREATE ACCOUNT', 'LOGIN']) {
    assert.ok(header.includes('>' + text + '<'), 'top bar missing: ' + text);
  }
  assert.ok(header.includes('https://discord.gg/ndh9aMhT9a'));
  assert.match(header, /href="<%= mzpPortalGuides %>">GUIDES<\/a>/);
  assert.match(header, /playEnabled[\s\S]*href="\/play"/);
});

test('home route passes live Portal v4 data', () => {
  const server = read('server.js');
  assert.match(server, /portalV4\.weekendState\(now\)/);
  assert.match(server, /portalV4\.bakuClock\(now\)/);
  assert.match(server, /portalTips: portalV4\.PORTAL_TIPS/);
});

test('guides and player search routes expose real read-only data', () => {
  const server = read('server.js');
  assert.match(server, /app\.get\('\/players\/search'/);
  assert.match(server, /app\.get\('\/guides'/);
  assert.match(server, /app\.get\('\/rates'/);
  assert.match(server, /res\.redirect\(301, '\/guides#rates'\)/);
  assert.ok(server.includes('FROM \\`Character\\` c'), 'search query reads Character');
  assert.match(server, /LEFT JOIN GuildMember gm ON gm\.Name = c\.Name/);
  assert.match(server, /LEFT JOIN MEMB_STAT ms ON ms\.memb___id = c\.AccountID/);
  assert.match(server, /isCharacterPlaying\(row\.ConnectStat, row\.GameIDC, row\.Name\)/);
  assert.match(server, /rates: portalV4\.LIVE_RATES/);

  const guides = read('views', 'guides.ejs');
  for (const text of [
    'Starter Guide', '75x', '100x weekend', 'Friday 00:00', 'Monday 00:00',
    'Asia/Baku (GMT+4)', 'ItemDropRate=65', '50x Zen', '350 reset',
    '5M Zen', '5,000,000 Zen', 'DW 300, DK 350, FE 350, MG 400', 'Limit 20',
    'F9', 'MU Helper', 'href="/play"', 'href="/download"', 'href="/register"',
    '/players/search', 'https://discord.gg/ndh9aMhT9a'
  ]) {
    assert.ok(guides.includes(text), 'guides.ejs missing: ' + text);
  }

  const search = read('views', 'players_search.ejs');
  for (const text of [
    'Player Search', 'action="/players/search"', 'row.ClassName', 'row.Level',
    'row.Resets', 'row.GuildName', 'row.isOnline', 'Online', 'Offline',
    'No characters found', 'mzp-empty-state'
  ]) {
    assert.ok(search.includes(text), 'players_search.ejs missing: ' + text);
  }
});

test('Portal v4 CSS layers, modern color functions, container queries and view transitions', () => {
  const css = read('public', 'css', 'muazzam-portal.css');
  assert.match(css, /@layer tokens, base, layout, components, utilities;/);
  for (const layer of ['tokens', 'base', 'layout', 'components', 'utilities']) {
    assert.ok(css.includes('@layer ' + layer + ' {'), 'missing layer ' + layer);
  }
  assert.match(css, /oklch\(/);
  assert.match(css, /color-mix\(in oklab/);
  assert.match(css, /backdrop-filter/);
  assert.match(css, /@container mzp-rail/);
  assert.match(css, /@container mzp-card/);
  assert.match(css, /@container mzp-hero/);
  assert.match(css, /@view-transition \{ navigation: auto; \}/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*view-transition/);
  const tokens = read('public', 'themes', 'muazzam', 'tokens.css');
  assert.match(tokens, /@import url\('\/assets\/css\/bootstrap\.min\.css'\) layer\(base\)/);
  assert.match(tokens, /@layer tokens, base, layout, components, utilities;/);
  const head = read('views', 'partials', 'site_head.ejs');
  assert.match(head, /siteSettings\.theme !== "muazzam-portal"[\s\S]*bootstrap\.min\.css/);
  assert.ok(fs.existsSync(path.join(WEB, 'public', 'themes', 'muazzam', 'divider.svg')));
});

test('player search has a clean progressive loading state', () => {
  const view = read('views', 'players_search.ejs');
  assert.match(view, /data-mzp-search-loading/);
  assert.match(view, /mzp-btn__spinner/);
  assert.match(view, /mzp-btn__label/);
  const js = read('public', 'js', 'muazzam-portal.js');
  assert.match(js, /is-loading/);
  assert.match(js, /aria-busy/);
  assert.match(js, /searchForm\.submit\(\)/);
});

test('Portal v4 EJS templates compile', () => {
  for (const file of ['home_portal.ejs', 'guides.ejs', 'players_search.ejs', path.join('partials', 'portal_header.ejs'), path.join('partials', 'portal_footer.ejs')]) {
    const source = read('views', file);
    assert.doesNotThrow(() => ejs.compile(source, { filename: path.join(WEB, 'views', file) }), file);
  }
});
