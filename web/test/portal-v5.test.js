'use strict';

// Portal v5 (A+C hybrid) feature tests: reset calculator math, class profiles,
// patch timeline, read-only market, character profile privacy/validation,
// 0.97k inventory blob parser edge cases, and A+C layout invariants.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');
const portalV5 = require('../lib/portal-v5');
const portalTools = require('../public/js/portal-tools');

const WEB = path.join(__dirname, '..');
const read = (...parts) => fs.readFileSync(path.join(WEB, ...parts), 'utf8');

function encodeSlot(opts) {
  const section = Number(opts.section) || 0;
  const index = Number(opts.index) || 0;
  const level = Number(opts.level) || 0;
  const add = Number(opts.add) || 0;
  const skill = opts.skill ? 1 : 0;
  const luck = opts.luck ? 1 : 0;
  const excellent = Number(opts.excellent) || 0;
  const serial = Number(opts.serial) || 0;
  const itemIndex = section * 32 + index;
  const b = Buffer.alloc(10, 0);
  b[0] = itemIndex & 0xff;
  b[1] = ((level & 0x0f) * 8) | (skill ? 0x80 : 0) | (luck ? 0x04 : 0) | (add & 3);
  b[2] = 255;
  b[3] = (serial >>> 24) & 0xff;
  b[4] = (serial >>> 16) & 0xff;
  b[5] = (serial >>> 8) & 0xff;
  b[6] = serial & 0xff;
  b[7] = 0;
  if (itemIndex & 0x100) b[7] |= 0x80;
  if (add > 3) b[7] |= 0x40;
  b[7] |= excellent & 0x3f;
  b[8] = 0;
  b[9] = ((itemIndex & 0x1e0) >> 5) & 0xff;
  return b;
}

const ITEM_DEFS = new Map([
  ['0:0', { name: 'Kris' }],
  ['2:0', { name: 'Test Armor' }]
]);

function sampleInventory() {
  const buf = Buffer.alloc(760, 0xff);
  buf.set(encodeSlot({ section: 0, index: 0, level: 4, add: 6, skill: 1, luck: 1, excellent: 3 }), 0);
  buf.set(encodeSlot({ section: 2, index: 0, level: 2, add: 0 }), 3 * 10);
  buf.set(encodeSlot({ section: 15, index: 31 }), 5 * 10);
  // Bag slot item (slot 12+) must not appear in the equipment grid.
  buf.set(encodeSlot({ section: 0, index: 0, level: 9 }), 12 * 10);
  return buf;
}

function baseLocals(extra) {
  return {
    siteSettings: { theme: 'muazzam-portal' },
    siteInfo: { title: '' },
    language: 'en',
    locale: 'en-US',
    appName: 'MUAZZAM Online: Classic',
    pageTitle: 'MUAZZAM Online: Classic',
    page: 'home',
    session: null,
    playEnabled: true,
    assetsVersion: 'test',
    year: 2026,
    t: (value) => value,
    encodeURIComponent,
    playersOnline: 14,
    serverClockBaku: '12:34:56',
    portalTopPlayers: [],
    discordInviteUrl: '',
    turnstileSiteKey: '',
    timeZone: '',
    currentQuery: {},
    ...extra
  };
}

test('Reset Calculator math is exact for every class, cap and Zen total', () => {
  const rates = portalV5.LIVE_RATES;
  const expected = { DW: 300, DK: 350, FE: 350, MG: 400 };
  assert.deepEqual(portalTools.calcReset('DW', 0, rates), {
    classKey: 'DW', resets: 0, perReset: 300, totalPoints: 0, costZen: 5000000, totalZen: 0, cap: 20, remaining: 20
  });
  for (const [key, points] of Object.entries(expected)) {
    const one = portalTools.calcReset(key, 1, rates);
    assert.equal(one.perReset, points);
    assert.equal(one.totalPoints, points);
    assert.equal(one.totalZen, 5000000);
    const max = portalTools.calcReset(key, 20, rates);
    assert.equal(max.totalPoints, points * 20);
    assert.equal(max.totalZen, 100000000);
    assert.equal(max.remaining, 0);
    assert.equal(max.resets, 20);
  }
  assert.equal(portalTools.calcReset('MG', 25, rates).resets, 20, 'clamps above cap');
  assert.equal(portalTools.calcReset('DK', -3, rates).resets, 0, 'clamps below zero');
  assert.equal(portalTools.calcReset('XX', 5, rates), null, 'unknown class rejected');
  assert.equal(portalV5.calcReset('DK', 3, rates).totalPoints, 1050);
  assert.equal(portalV5.formatNumber(5000000), '5,000,000');
  assert.equal(portalV5.formatNumber(100000000), '100,000,000');
  assert.equal(portalV5.formatNumber(0), '0');
});

test('class profiles and patch timeline carry real portal v5 facts', () => {
  assert.deepEqual(portalV5.CLASS_PROFILES.map((c) => c.key), ['DW', 'DK', 'FE', 'MG']);
  for (const profile of portalV5.CLASS_PROFILES) {
    assert.ok(profile.name && profile.role && profile.primaryStats && profile.startingMap);
    assert.ok(profile.icon.startsWith('/assets/images/classes/'));
    assert.equal(profile.resetPoints, portalV5.LIVE_RATES.resetPoints[profile.key]);
    assert.ok(profile.levelPoints === 5 || (profile.key === 'MG' && profile.levelPoints === 7));
  }
  const mg = portalV5.CLASS_PROFILES.find((c) => c.key === 'MG');
  assert.equal(mg.resetPoints, 400);
  assert.match(mg.unlockNote, /Lv\. 220/);
  const timeline = portalV5.PATCH_TIMELINE.map((item) => [item.tag, item.title, item.text].join(' ')).join(' ');
  for (const fact of ['0.97k', 'Linux', 'WebGPU', 'Vanilla+', 'Sprint 2', 'MU Helper', 'F9', '/play/game/', 'WASM']) {
    assert.ok(timeline.includes(fact), 'timeline missing: ' + fact);
  }
});

test('Market v1 is Discord-linked and read-only with zero DB mutations', () => {
  const server = read('server.js');
  assert.match(server, /app\.get\('\/market'/);
  const market = read('views', 'market.ejs');
  for (const text of [
    'Market', '#selling', '#buying', 'discordInviteUrl',
    'No Pay-to-Win', 'Zen', 'Market v1', 'no escrow', 'P2P', '/players/search', '/guides#rates'
  ]) {
    assert.ok(market.includes(text), 'market.ejs missing: ' + text);
  }
  assert.ok(!market.includes('<form'), 'Market v1 must not post listings or mutations');
  assert.ok(!/INSERT INTO|UPDATE |DELETE FROM/i.test(market), 'Market v1 view must stay read-only');
});

test('character name validation is strict', () => {
  for (const name of ['SampleName', 'Aether', 'DW_1', 'Abcd', 'abcdefghij']) {
    assert.equal(portalV5.validateCharacterName(name), true, name);
  }
  for (const name of ['', 'abc', 'abcdefghijk', '../x', 'a b', '<script>', 'abc-def', null, undefined, 12345, 'éééé']) {
    assert.equal(portalV5.validateCharacterName(name), false, String(name));
  }
  assert.equal(portalV5.safeCharacterLabel('SampleName'), 'SampleName');
  assert.equal(portalV5.safeCharacterLabel('../bad'), '');
});

test('inventory blob parser follows the 0.97k 10-byte stride and equipment order', () => {
  assert.equal(portalV5.INVENTORY_STRIDE_BYTES, 10);
  assert.equal(portalV5.INVENTORY_EQUIP_SLOTS, 12);
  assert.equal(portalV5.INVENTORY_TOTAL_SLOTS, 76);
  assert.deepEqual(portalV5.EQUIP_SLOTS.map((slot) => slot.label), [
    'Weapon', 'Shield', 'Helm', 'Armor', 'Pants', 'Gloves',
    'Boots', 'Wings', 'Pet', 'Pendant', 'Ring 1', 'Ring 2'
  ]);

  const parsed = portalV5.parseInventory(sampleInventory(), ITEM_DEFS);
  assert.equal(parsed.available, true);
  assert.equal(parsed.slots.length, 12);
  assert.equal(parsed.slots[0].label, 'Weapon');
  assert.equal(parsed.slots[0].empty, false);
  assert.equal(parsed.slots[0].item.known, true);
  assert.equal(parsed.slots[0].item.name, 'Kris');
  assert.equal(parsed.slots[0].item.section, 0);
  assert.equal(parsed.slots[0].item.index, 0);
  assert.equal(parsed.slots[0].item.level, 4);
  assert.equal(parsed.slots[0].item.add, 6);
  assert.equal(parsed.slots[0].item.skill, 1);
  assert.equal(parsed.slots[0].item.luck, 1);
  assert.equal(parsed.slots[0].item.excellent, 3);
  assert.equal(parsed.slots[0].item.icon, '/assets/items/0/0.jpg');

  assert.equal(parsed.slots[1].empty, true);
  assert.equal(parsed.slots[1].item, null);
  assert.equal(parsed.slots[3].empty, false);
  assert.equal(parsed.slots[3].item.name, 'Test Armor');
  assert.equal(parsed.slots[3].item.level, 2);
  assert.equal(parsed.slots[3].item.add, 0);
  assert.deepEqual(parsed.slots[5].item, { known: false, section: 15, index: 31 });
  assert.equal(parsed.slots[5].empty, false);
  assert.equal(parsed.slots[7].empty, true, 'unknown section/index without definition must not be invented');
  assert.equal(parsed.slots[11].label, 'Ring 2');
  assert.equal(parsed.slots[11].empty, true);
});

test('inventory parser handles missing, short and empty blobs safely', () => {
  const missing = portalV5.parseInventory(null, ITEM_DEFS);
  assert.equal(missing.available, false);
  assert.equal(missing.slots.length, 12);
  assert.ok(missing.slots.every((slot) => slot.empty === true && slot.item === null));

  const short = portalV5.parseInventory(Buffer.alloc(119, 0xff), ITEM_DEFS);
  assert.equal(short.available, false);
  assert.ok(short.slots.every((slot) => slot.empty));

  const empty = portalV5.parseInventory(Buffer.alloc(760, 0xff), ITEM_DEFS);
  assert.equal(empty.available, true);
  assert.ok(empty.slots.every((slot) => slot.empty && slot.item === null));
  assert.equal(empty.slots[0].label, 'Weapon');

  const uint8 = portalV5.parseInventory(new Uint8Array(sampleInventory()), ITEM_DEFS);
  assert.equal(uint8.available, true);
  assert.equal(uint8.slots[0].item.name, 'Kris');
});

test('stat bars scale relative to the highest attribute', () => {
  const bars = portalV5.statBars({ strength: 500, dexterity: 300, vitality: 450, energy: 100 });
  assert.deepEqual(bars.map((b) => b.key), ['STR', 'AGI', 'VIT', 'ENE']);
  assert.deepEqual(bars.map((b) => b.value), [500, 300, 450, 100]);
  assert.deepEqual(bars.map((b) => b.pct), [100, 60, 90, 20]);
  const zeros = portalV5.statBars({ strength: 0, dexterity: 0, vitality: 0, energy: 0 });
  assert.deepEqual(zeros.map((b) => b.pct), [0, 0, 0, 0]);
});

test('public character projection allowlists fields and never leaks private data', () => {
  const row = {
    Name: 'SampleName', Class: 16, cLevel: 400, ResetCount: 12, GrandResetCount: 1,
    Strength: 500, Dexterity: 300, Vitality: 450, Energy: 100, MapNumber: 2,
    Inventory: sampleInventory(), GuildName: 'Obsidian Court',
    ConnectStat: 1, GameIDC: 'SampleName',
    AccountID: 'secret-account-id', email: 'private@example.com', IP: '203.0.113.9',
    password: 'hunter2', warehouse: 'warehouse-secret', authToken: 'token-secret'
  };
  const built = portalV5.buildPublicCharacter(row, {
    itemDefsMap: ITEM_DEFS,
    getClassName: () => 'Blade Knight',
    getClassIcon: () => '/assets/images/classes/dk.svg',
    getMapName: () => 'Devias',
    isCharacterPlaying: (stat, active, name) => Number(stat) === 1 && active === name
  });
  assert.equal(built.name, 'SampleName');
  assert.equal(built.className, 'Blade Knight');
  assert.equal(built.level, 400);
  assert.equal(built.resets, 12);
  assert.equal(built.resetCap, 20);
  assert.equal(built.guildName, 'Obsidian Court');
  assert.equal(built.mapName, 'Devias');
  assert.equal(built.isOnline, true);
  assert.equal(built.equipment.slots[0].item.name, 'Kris');
  assert.equal(built.stats.find((s) => s.key === 'STR').pct, 100);

  const serialized = JSON.stringify(built);
  for (const secret of ['secret-account-id', 'private@example.com', '203.0.113.9', 'hunter2', 'warehouse-secret', 'token-secret']) {
    assert.ok(!serialized.includes(secret), 'leaked private value: ' + secret);
  }
  assert.ok(!Object.hasOwn(built, 'Inventory'));
  assert.ok(!Object.hasOwn(built, 'AccountID'));
  assert.ok(!Object.hasOwn(built, 'email'));
  assert.ok(!Object.hasOwn(built, 'ip'));
  assert.ok(!Object.hasOwn(built, 'password'));
  assert.ok(!Object.hasOwn(built, 'warehouse'));
  assert.ok(!Object.hasOwn(built, 'authToken'));
});

test('character profile route is strict, parameterized, read-only and links from search/rankings/top 5', () => {
  const server = read('server.js');
  const start = server.indexOf("app.get('/character/:name'");
  assert.ok(start > 0, 'character route exists');
  const end = server.indexOf("app.get('/market'", start);
  const route = server.slice(start, end);
  assert.match(route, /portalV5\.validateCharacterName\(rawName\)/);
  assert.match(route, /WHERE c\.Name = \?/);
  assert.match(route, /\[rawName\]/);
  assert.match(route, /res\.status\(404\)\.render\('character_profile'/);
  assert.match(route, /portalV5\.buildPublicCharacter\(rows\[0\],/);
  const selectList = route.match(/SELECT([\s\S]*?)FROM/);
  assert.ok(selectList, 'SELECT list found');
  assert.ok(!/AccountID|email|password|warehouse|authToken|\bIP\b/i.test(selectList[1]), 'route SELECT must not expose private fields');

  const view = read('views', 'character_profile.ejs');
  for (const text of [
    'Character Profile', 'Character Not Found', 'character.stats', 'character.equipment.slots',
    'character.resetCap', 'Empty', 'Unknown item', '/players/search', '/guides#reset-calculator'
  ]) assert.ok(view.includes(text), 'character_profile.ejs missing: ' + text);
  for (const forbidden of ['.AccountID', '.email', '.IP', '.password', '.warehouse', '.authToken', '.Inventory']) {
    assert.ok(!view.includes(forbidden), 'character profile view must not reference ' + forbidden);
  }

  for (const file of [
    path.join('views', 'partials', 'portal_sidebar_right.ejs'),
    path.join('views', 'rankings.ejs'),
    path.join('views', 'players_search.ejs')
  ]) {
    const source = read(file);
    assert.ok(source.includes('/character/<%= encodeURIComponent('), file + ' must link characters to /character/<encodedName>');
  }
});

test('guides calculator markup, browser tools and A+C layout contracts are wired', () => {
  const guides = read('views', 'guides.ejs');
  for (const text of [
    'data-mzp-calculator', 'data-reset-cost', 'data-reset-limit',
    'data-points-dw', 'data-points-dk', 'data-points-fe', 'data-points-mg',
    'id="mzp-reset-class"', 'id="mzp-reset-current"', 'data-mzp-reset-points', 'data-mzp-reset-zen'
  ]) assert.ok(guides.includes(text), 'guides calculator missing: ' + text);

  const js = read('public', 'js', 'muazzam-portal.js');
  for (const text of ['MuPortalTools.calcReset', 'data-mzp-classes', 'ArrowRight', 'touchstart', 'touchend', 'data-mzp-tip-next']) {
    assert.ok(js.includes(text), 'portal JS missing: ' + text);
  }
  const footer = read('views', 'partials', 'site_footer.ejs');
  assert.ok(
    footer.indexOf('/js/portal-tools.js') < footer.indexOf('/js/muazzam-portal.js'),
    'portal-tools loads before muazzam-portal'
  );

  const css = read('public', 'css', 'muazzam-portal.css');
  const tokens = read('public', 'themes', 'muazzam', 'tokens.css');
  for (const value of ['#110c0f', '#1c1216', '#4a1c24', '#f3ede0', '#e9e0cc', '#231f1a', '#61564a', '#6e1f2b']) {
    assert.ok(tokens.includes(value), 'A+C token missing: ' + value);
  }
  assert.match(css, /grid-template-columns: var\(--mzp-side-width-left\) minmax\(0, 1fr\) var\(--mzp-side-width-right\)/);
  assert.match(css, /container-name: mzp-content/);
  assert.match(css, /container-name: mzp-sidebar/);
  assert.match(css, /@container mzp-content/);
  assert.match(css, /@container mzp-sidebar/);
  assert.match(css, /oklch\(/);
  assert.match(css, /color-mix\(in oklab/);
  assert.match(css, /@view-transition \{ navigation: auto; \}/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /@media \(max-width: 767px\)/);
  assert.match(css, /min-height: 44px/);
  assert.match(css, /overflow-x: hidden/);
  assert.match(css, /\.mzp-stat-fill--pct-100 \{ width: 100%; \}/);
  assert.match(css, /\.mzp-stat-fill--pct-0 \{ width: 0%; \}/);
  assert.match(css, /\.mzp-actions--center \{ justify-content: center; \}/);

  const artReadme = read('public', 'themes', 'muazzam', 'art', 'README.md');
  for (const slot of ['hero-classic.webp', 'card-community.webp', 'card-guides.webp']) {
    assert.ok(artReadme.includes(slot), 'art README documents ' + slot);
  }
  assert.match(artReadme, /temporary|placeholder/i);
  const artFiles = fs.readdirSync(path.join(WEB, 'public', 'themes', 'muazzam', 'art'));
  assert.ok(!artFiles.some((name) => /webzen/i.test(name)), 'no Webzen logo asset in art slots');
});

test('EJS views render with real-shaped mock data and no private fields', async () => {
  const built = portalV5.buildPublicCharacter({
    Name: 'SampleName', Class: 16, cLevel: 400, ResetCount: 12, GrandResetCount: 1,
    Strength: 500, Dexterity: 300, Vitality: 450, Energy: 100, MapNumber: 2,
    Inventory: sampleInventory(), GuildName: 'Obsidian Court',
    ConnectStat: 1, GameIDC: 'SampleName', AccountID: 'secret-account-id', email: 'private@example.com'
  }, {
    itemDefsMap: ITEM_DEFS,
    getClassName: () => 'Blade Knight',
    getClassIcon: () => '/assets/images/classes/dk.svg',
    getMapName: () => 'Devias',
    isCharacterPlaying: () => true
  });
  const top5 = [
    { Name: 'SampleName', ClassName: 'Blade Knight', cLevel: 400, ResetCount: 12 }
  ];
  const common = baseLocals({ portalTopPlayers: top5 });
  const homeHtml = await ejs.renderFile(path.join(WEB, 'views', 'home_portal.ejs'), baseLocals({
    ...common,
    news: [{ id: 7, title: 'Realm News', excerpt: 'Real news row.', created_at: '2026-12-28T00:00:00Z' }],
    classProfiles: portalV5.CLASS_PROFILES,
    patchTimeline: portalV5.PATCH_TIMELINE,
    portalTips: ['Tip one', 'Tip two']
  }));
  assert.match(homeHtml, /MUAZZAM/);
  assert.match(homeHtml, /DW \+300 \/ reset/);
  assert.match(homeHtml, /MG \+400 \/ reset/);
  assert.match(homeHtml, /Realm News/);
  assert.match(homeHtml, /Classic Patch Timeline/);
  assert.match(homeHtml, /data-mzp-classes/);
  assert.match(homeHtml, /href="\/character\/SampleName"/);
  assert.ok(!homeHtml.includes('secret-account-id'));
  assert.ok(!/100x/i.test(homeHtml), 'home must not advertise an unenforced 100x rate');
  assert.ok(!homeHtml.includes('discord.gg'), 'home must hide Discord links when the invite is unset');

  const marketHtml = await ejs.renderFile(path.join(WEB, 'views', 'market.ejs'), baseLocals({ ...common, page: 'market' }));
  assert.match(marketHtml, /#selling/);
  assert.match(marketHtml, /#buying/);
  assert.ok(!marketHtml.includes('discord.gg'), 'market must hide Discord links when the invite is unset');
  const marketWithDiscord = await ejs.renderFile(path.join(WEB, 'views', 'market.ejs'), baseLocals({
    ...common, page: 'market', discordInviteUrl: 'https://discord.gg/test-invite'
  }));
  assert.match(marketWithDiscord, /href="https:\/\/discord\.gg\/test-invite"/);

  const guidesHtml = await ejs.renderFile(path.join(WEB, 'views', 'guides.ejs'), baseLocals({ ...common, page: 'guides', rates: portalV5.LIVE_RATES }));
  assert.match(guidesHtml, /Reset Calculator/);
  assert.match(guidesHtml, /data-points-dw="300"/);
  assert.match(guidesHtml, /data-points-mg="400"/);
  assert.match(guidesHtml, /~32\.5%/);
  assert.match(guidesHtml, /Verify In-Game/);
  assert.ok(!guidesHtml.includes('discord.gg'), 'guides must hide Discord links when the invite is unset');
  const guidesWithDiscord = await ejs.renderFile(path.join(WEB, 'views', 'guides.ejs'), baseLocals({
    ...common, page: 'guides', rates: portalV5.LIVE_RATES, discordInviteUrl: 'https://discord.gg/test-invite'
  }));
  assert.match(guidesWithDiscord, /href="https:\/\/discord\.gg\/test-invite"/);

  const profileHtml = await ejs.renderFile(path.join(WEB, 'views', 'character_profile.ejs'), baseLocals({
    ...common, page: 'character', notFound: false, character: built
  }));
  assert.match(profileHtml, /SampleName/);
  assert.match(profileHtml, /Kris/);
  assert.match(profileHtml, /12 \/ 20/);
  assert.match(profileHtml, /data-equip-slot="0"/);
  assert.match(profileHtml, /Unknown item \(15:31\)/);
  assert.match(profileHtml, /class="mzp-stat-fill mzp-stat-fill--pct-100" data-stat-pct="100"/);
  assert.ok(!/style\s*=/.test(profileHtml), 'profile must not emit CSP-blocked inline styles');
  for (const secret of ['secret-account-id', 'private@example.com', 'hunter2']) {
    assert.ok(!profileHtml.includes(secret), 'profile view leaked ' + secret);
  }

  const notFoundHtml = await ejs.renderFile(path.join(WEB, 'views', 'character_profile.ejs'), baseLocals({
    ...common, page: 'character', notFound: true, queryName: '', character: null
  }));
  assert.match(notFoundHtml, /Character Not Found/);
});

test('Portal chrome gates browser play and Discord links on configuration', async () => {
  const leftNoPlay = await ejs.renderFile(path.join(WEB, 'views', 'partials', 'portal_sidebar_left.ejs'), baseLocals({ playEnabled: false }));
  assert.ok(!leftNoPlay.includes('PLAY IN BROWSER'));
  assert.ok(!leftNoPlay.includes('href="/play"'));
  const leftPlay = await ejs.renderFile(path.join(WEB, 'views', 'partials', 'portal_sidebar_left.ejs'), baseLocals({ playEnabled: true }));
  assert.match(leftPlay, /href="\/play"/);

  const headerNoDiscord = await ejs.renderFile(path.join(WEB, 'views', 'partials', 'portal_header.ejs'), baseLocals({ discordInviteUrl: '' }));
  assert.ok(!headerNoDiscord.includes('>DISCORD<'));
  assert.ok(!headerNoDiscord.includes('discord.gg'));
  const headerDiscord = await ejs.renderFile(path.join(WEB, 'views', 'partials', 'portal_header.ejs'), baseLocals({ discordInviteUrl: 'https://discord.gg/test-invite' }));
  assert.match(headerDiscord, /href="https:\/\/discord\.gg\/test-invite"[^>]*>DISCORD</);

  const rightNoDiscord = await ejs.renderFile(path.join(WEB, 'views', 'partials', 'portal_sidebar_right.ejs'), baseLocals({ discordInviteUrl: '' }));
  assert.ok(!rightNoDiscord.includes('#chatting'));
  const rightDiscord = await ejs.renderFile(path.join(WEB, 'views', 'partials', 'portal_sidebar_right.ejs'), baseLocals({ discordInviteUrl: 'https://discord.gg/test-invite' }));
  assert.match(rightDiscord, /href="https:\/\/discord\.gg\/test-invite"/);
});

test('character profile loads portal CSS on classic and daedalus themes', async () => {
  for (const theme of ['classic', 'daedalus-dk']) {
    const html = await ejs.renderFile(path.join(WEB, 'views', 'character_profile.ejs'), baseLocals({
      siteSettings: { theme },
      page: 'character',
      notFound: true,
      queryName: '',
      character: null,
      playEnabled: false
    }));
    assert.match(html, /\/themes\/muazzam\/tokens\.css/);
    assert.match(html, /\/css\/muazzam-portal\.css/);
    assert.match(html, /class="[^"]*theme-muazzam-portal/);
    assert.ok(!html.includes('/assets/css/bootstrap.min.css'), 'portal tokens import bootstrap in a layer instead of duplicate links');
  }
});

test('Portal v5 native interaction, safe-area and typography contracts hold', () => {
  const css = read('public', 'css', 'muazzam-portal.css');
  const head = read('views', 'partials', 'site_head.ejs');
  const search = read('views', 'players_search.ejs');
  const js = read('public', 'js', 'muazzam-portal.js');

  assert.match(head, /viewport-fit=cover/);
  assert.match(head, /interactive-widget=resizes-content/);
  assert.match(css, /-webkit-tap-highlight-color: transparent/);
  assert.match(css, /-webkit-text-size-adjust: 100%/);
  assert.match(css, /touch-action: manipulation/);
  assert.match(css, /user-select: none/);
  assert.match(css, /@media \(hover: hover\) and \(pointer: fine\)/);
  assert.ok(!css.includes('@media (hover: none)'), 'old hover:none fallback should be replaced by pointer-gated hover');
  assert.match(css, /font-size: 16px/);
  assert.match(css, /min-height: 100dvh/);
  assert.match(css, /env\(safe-area-inset-bottom/);
  assert.match(css, /env\(safe-area-inset-left/);
  assert.match(css, /overscroll-behavior: contain/);
  assert.match(css, /scroll-margin-top:/);
  assert.match(css, /text-wrap: balance/);
  assert.match(css, /text-wrap: pretty/);
  assert.match(css, /:active/);
  assert.match(css, /scroll-snap-type: x proximity/);

  assert.match(search, /placeholder="Enter a character name…"/);
  assert.match(search, /autocapitalize="none"/);
  assert.match(search, /autocorrect="off"/);
  assert.match(search, /enterkeyhint="search"/);
  assert.match(js, /pointerdown/);
  assert.match(js, /topbar\.contains\(event\.target\)/);
});
