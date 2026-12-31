'use strict';

// Portal v5 (A+C hybrid) invariants: real 0.97.57 tips, Asia/Baku GMT+4
// clock, theme tokens, layout shell, market, guides, player search, and
// character route wiring.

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

test('Portal does not advertise an unenforced weekend EXP bonus', () => {
  assert.equal(portal.weekendState, undefined);
  for (const file of [
    ['lib', 'portal-v4.js'], ['lib', 'portal-v5.js'], ['public', 'js', 'muazzam-portal.js'],
    ['views', 'home_portal.ejs'], ['views', 'guides.ejs'],
    ['views', 'partials', 'portal_sidebar_left.ejs'], ['views', 'partials', 'portal_sidebar_right.ejs'],
    ['views', 'partials', 'site_head.ejs']
  ]) {
    const source = read(...file);
    assert.ok(!/Weekend 100x|100x weekend|100x Weekend|\b100x\b/i.test(source), file.join('/') + ' must not advertise unenforced 100x');
  }
});

test('LIVE_RATES matches the applied Common.dat / Command.dat values', () => {
  assert.deepEqual(portal.LIVE_RATES, {
    baseExp: 75,
    itemDropRate: 65,
    moneyAmountDropRate: 5000,
    zenMultiplier: 50,
    maxLevel: 400,
    resetLevel: 350,
    resetCostZen: 5000000,
    resetLimit: 20,
    resetPoints: { DW: 300, DK: 350, FE: 350, MG: 400 }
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
  assert.match(tips, /Base EXP is 75x/);
  assert.doesNotMatch(tips, /100x/i);
  assert.match(tips, /ItemDropRate=65/);
  assert.match(tips, /50x base/);
});

test('theme tokens define the Portal v5 A+C palette and fonts', () => {
  const tokens = read('public', 'themes', 'muazzam', 'tokens.css');
  for (const value of ['#110c0f', '#1c1216', '#4a1c24', '#f3ede0', '#e9e0cc', '#231f1a', '#61564a', '#6e1f2b']) {
    assert.ok(tokens.includes(value), 'missing token ' + value);
  }
  assert.match(tokens, /font-family: 'Cinzel'/);
  assert.match(tokens, /font-family: 'Noto Sans'/);
  assert.match(tokens, /oklch\(/);
  assert.match(tokens, /color-mix\(in oklab/);
  const head = read('views', 'partials', 'site_head.ejs');
  assert.ok(head.indexOf('/themes/muazzam/tokens.css') < head.indexOf('/css/muazzam-portal.css'), 'tokens load before portal CSS');
  assert.ok(head.includes('content="#110c0f"'));
  for (const art of ['hero-classic.webp', 'card-news.webp', 'card-guides.webp', 'card-downloads.webp', 'card-community.webp', 'card-support.webp']) {
    assert.ok(fs.existsSync(path.join(WEB, 'public', 'themes', 'muazzam', 'art', art)), 'missing art slot ' + art);
  }
  assert.ok(head.includes('/themes/muazzam/art/hero-classic.webp'), 'preloads Portal v5 hero slot');
});

test('Portal v5 home exposes the A+C editorial modules and hero art slots', () => {
  const home = read('views', 'home_portal.ejs');
  for (const text of [
    "include('partials/site_head'", "include('partials/site_footer')",
    "include('partials/portal_sidebar_left')", "include('partials/portal_sidebar_right')",
    'mzp-frame', 'mzp-layout', 'mzp-parchment',
    'Classes &amp; reset bonuses', 'data-mzp-classes', 'role="tab"', 'role="tabpanel"',
    'Latest News', 'No news yet', 'DID YOU KNOW?', 'data-mzp-tips', 'data-mzp-tip-next',
    'Classic Patch Timeline', '0.97k', '0.97.57', 'mzp-timeline',
    '/themes/muazzam/art/hero-classic.webp', '/themes/muazzam/art/card-community.webp', '/themes/muazzam/art/card-guides.webp',
    "const portalGuideUrl = '/guides';", 'href="/players/search"', 'href="<%= portalMarketUrl %>"',
    'discordInviteUrl', 'id="support"'
  ]) {
    assert.ok(home.includes(text), 'home_portal.ejs missing: ' + text);
  }
  assert.ok(!home.includes('Webzen'), 'home must not reference Webzen branding');
  assert.ok(!home.includes('TCP 44405'), 'do not expose internal ports');
  assert.ok(!home.includes('REPLACE-WITH-MUAZZAM-INVITE'));

  const left = read('views', 'partials', 'portal_sidebar_left.ejs');
  for (const text of [
    'PLAY IN BROWSER', 'href="/play"', '>News<', 'Wiki &amp; Guides', '>Market<', '>Rankings<', '>Download<',
    'Server Status', 'Players online', '<dt>EXP</dt><dd>75x</dd>', '350 / Cap 20', 'No Pay-to-Win', 'playersOnline', 'mzpCanPlay'
  ]) assert.ok(left.includes(text), 'left sidebar missing: ' + text);

  const right = read('views', 'partials', 'portal_sidebar_right.ejs');
  for (const text of [
    'Asia/Baku (GMT+4)', 'Discord', 'discordInviteUrl',
    '#chatting', '#lfp', '#selling', '#buying',
    'Top 5', '/character/<%= encodeURIComponent(row.Name) %>', 'portalTopPlayers'
  ]) assert.ok(right.includes(text), 'right sidebar missing: ' + text);
  assert.ok(!right.includes('Weekend 100x'));
  assert.ok(!right.includes('data-mzp-weekend'));

  const footer = read('views', 'partials', 'portal_footer.ejs');
  assert.ok(!footer.includes('44405') && !footer.includes('55901'), 'footer hides internal ports');
});

test('Portal top bar keeps concise links, Discord invite and conditional PLAY', () => {
  const header = read('views', 'partials', 'portal_header.ejs');
  for (const text of ['NEWS', 'GUIDES', 'MARKET', 'RANKINGS', 'DOWNLOAD', 'DISCORD', 'SUPPORT', 'CREATE ACCOUNT', 'LOGIN']) {
    assert.ok(header.includes('>' + text + '<'), 'top bar missing: ' + text);
  }
  assert.ok(header.includes('discordInviteUrl'));
  assert.ok(!header.includes(['ndh9a', 'MhT9a'].join('')));
  assert.ok(header.includes('href="<%= mzpPortalGuides %>"') && header.includes('>GUIDES</a>'));
  assert.ok(header.includes('href="<%= mzpPortalMarket %>"') && header.includes('>MARKET</a>'));
  assert.match(header, /playEnabled[\s\S]*href="\/play"/);
});

test('home route passes live Portal v5 data and shared chrome', () => {
  const server = read('server.js');
  assert.doesNotMatch(server, /weekendState/);
  assert.match(server, /portalV4\.bakuClock\(now\)/);
  assert.match(server, /portalTips: portalV4\.PORTAL_TIPS/);
  assert.match(server, /classProfiles: portalV5\.CLASS_PROFILES/);
  assert.match(server, /patchTimeline: portalV5\.PATCH_TIMELINE/);
  assert.match(server, /async function buildPortalChrome/);
  assert.match(server, /portalTopPlayers: rankingView/);
  assert.match(server, /async function fetchPortalTopPlayers\(limit = 5\)/);
  assert.match(server, /const rankingView = await fetchPortalTopPlayers\(10\);/);
  assert.match(server, /LIMIT \$\{safeLimit\}/);
});

test('Discord invite is configured via environment and never hardcoded', () => {
  const server = read('server.js');
  assert.match(server, /process\.env\.DISCORD_INVITE_URL/);
  assert.match(server, /res\.locals\.discordInviteUrl = DISCORD_INVITE_URL/);
  for (const file of [
    ['views', 'home_portal.ejs'], ['views', 'guides.ejs'], ['views', 'market.ejs'],
    ['views', 'partials', 'portal_header.ejs'], ['views', 'partials', 'portal_sidebar_right.ejs']
  ]) {
    const source = read(...file);
    assert.ok(source.includes('discordInviteUrl'), file.join('/') + ' must read discordInviteUrl');
    assert.ok(!source.includes(['ndh9a', 'MhT9a'].join('')), file.join('/') + ' must not hardcode the placeholder invite');
  }
});

test('guides, market, character and player search routes expose real read-only data', () => {
  const server = read('server.js');
  assert.match(server, /app\.get\('\/players\/search'/);
  assert.match(server, /app\.get\('\/character\/:name'/);
  assert.match(server, /app\.get\('\/market'/);
  assert.match(server, /app\.get\('\/guides'/);
  assert.match(server, /app\.get\('\/wiki'/);
  assert.match(server, /app\.get\('\/rates'/);
  assert.match(server, /res\.redirect\(301, '\/guides#rates'\)/);
  assert.match(server, /res\.redirect\(301, '\/guides'\)/);
  assert.match(server, /FROM [^\n]*Character[^\n]* c/, 'search query reads Character');
  assert.match(server, /LEFT JOIN GuildMember gm ON gm\.Name = c\.Name/);
  assert.match(server, /LEFT JOIN MEMB_STAT ms ON ms\.memb___id = c\.AccountID/);
  assert.match(server, /isCharacterPlaying\(row\.ConnectStat, row\.GameIDC, row\.Name\)/);
  assert.match(server, /rates: portalV4\.LIVE_RATES/);
  assert.match(server, /res\.status\(404\)\.render\('character_profile'/);

  const guides = read('views', 'guides.ejs');
  for (const text of [
    'Starter Guide', '75x', 'AddExperienceRate_AL0..3=75',
    'ItemDropRate=65', '~32.5%', 'ItmRate=200', '50x Zen', '350 reset',
    '5M Zen', '5,000,000 Zen', 'DW 300, DK 350, FE 350, MG 400', 'Limit 20',
    'F9', 'MU Helper', 'href="/play"', 'href="/download"', 'href="/register"',
    '/players/search', 'discordInviteUrl',
    'data-mzp-calculator', 'Reset Calculator', 'Chaos Mix Reference', 'Verify In-Game',
    'Formula Reference', 'id="rates"', 'id="reset-calculator"', 'id="chaos-mix"', 'id="formulas"'
  ]) {
    assert.ok(guides.includes(text), 'guides.ejs missing: ' + text);
  }

  const search = read('views', 'players_search.ejs');
  for (const text of [
    'Player Search', 'action="/players/search"', 'row.ClassName', 'row.Level',
    'row.Resets', 'row.GuildName', 'row.isOnline', 'Online', 'Offline',
    'No characters found', 'mzp-empty-state', '/character/<%= encodeURIComponent(row.Name) %>'
  ]) {
    assert.ok(search.includes(text), 'players_search.ejs missing: ' + text);
  }
});

test('Portal v5 CSS layers, modern color functions, container queries and view transitions', () => {
  const css = read('public', 'css', 'muazzam-portal.css');
  assert.match(css, /@layer tokens, base, layout, components, utilities;/);
  for (const layer of ['tokens', 'base', 'layout', 'components', 'utilities']) {
    assert.ok(css.includes('@layer ' + layer + ' {'), 'missing layer ' + layer);
  }
  assert.match(css, /oklch\(/);
  assert.match(css, /color-mix\(in oklab/);
  assert.match(css, /@container mzp-sidebar/);
  assert.match(css, /@container mzp-content/);
  assert.match(css, /@container mzp-class-slide/);
  assert.match(css, /@view-transition \{ navigation: auto; \}/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*view-transition/);
  assert.match(css, /#110c0f/);
  assert.match(css, /#f3ede0/);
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

test('Portal v5 EJS templates compile', () => {
  for (const file of [
    'home_portal.ejs', 'guides.ejs', 'players_search.ejs', 'market.ejs', 'character_profile.ejs',
    path.join('partials', 'portal_header.ejs'), path.join('partials', 'portal_footer.ejs'),
    path.join('partials', 'portal_sidebar_left.ejs'), path.join('partials', 'portal_sidebar_right.ejs')
  ]) {
    const source = read('views', file);
    assert.doesNotThrow(() => ejs.compile(source, { filename: path.join(WEB, 'views', file) }), file);
  }
});
