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

test('Weekend 100x runs Saturday 00:00 to Monday 00:00 Asia/Baku', () => {
  // Friday 23:59:59 Baku -> starts in one second.
  let state = portal.weekendState(new Date('2026-12-25T19:59:59Z'));
  assert.equal(state.active, false);
  assert.equal(state.remainingSeconds, 1);
  assert.equal(state.remainingLabel, '00:00:01');
  assert.equal(state.stateLabel, 'STARTS IN');
  assert.equal(state.targetAt, '2026-12-25T20:00:00.000Z');

  // Saturday 00:00 Baku -> active for 48 hours.
  state = portal.weekendState(new Date('2026-12-25T20:00:00Z'));
  assert.equal(state.active, true);
  assert.equal(state.remainingSeconds, 48 * 3600);
  assert.equal(state.remainingLabel, '2d 00:00:00');
  assert.equal(state.stateLabel, 'ACTIVE · ENDS IN');
  assert.equal(state.targetAt, '2026-12-27T20:00:00.000Z');

  // Sunday 23:59:59 Baku -> one second left.
  state = portal.weekendState(new Date('2026-12-27T19:59:59Z'));
  assert.equal(state.active, true);
  assert.equal(state.remainingSeconds, 1);

  // Monday 00:00 Baku -> inactive, next start is the following Saturday.
  state = portal.weekendState(new Date('2026-12-27T20:00:00Z'));
  assert.equal(state.active, false);
  assert.equal(state.remainingSeconds, 5 * 86400);
  assert.equal(state.targetAt, '2027-01-01T20:00:00.000Z');

  // New Year rollover: Friday 01:00 Baku -> Saturday starts in 23 hours.
  state = portal.weekendState(new Date('2026-12-31T21:00:00Z'));
  assert.equal(state.active, false);
  assert.equal(state.remainingSeconds, 23 * 3600);
  assert.equal(state.targetAt, '2027-01-01T20:00:00.000Z');
});

test('did-you-know tips carry only real 0.97.57 facts', () => {
  const tips = portal.PORTAL_TIPS.join(' ');
  assert.match(tips, /Lv\. 350/);
  assert.match(tips, /5,000,000 Zen/);
  assert.match(tips, /5 stat points per level/);
  assert.match(tips, /Magic Gladiators earn 7/);
  assert.match(tips, /Weekend 100x/);
  assert.match(tips, /75x to 100x/);
  assert.match(tips, /Asia\/Baku \(GMT\+4\)/);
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
    'DID YOU KNOW?', 'No characters yet', 'No news yet'
  ]) {
    assert.ok(home.includes(text), 'home_portal.ejs missing: ' + text);
  }
  assert.ok(home.includes('https://discord.gg/ndh9aMhT9a'));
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
  assert.match(header, /playEnabled[\s\S]*href="\/play"/);
});

test('home route passes live Portal v4 data', () => {
  const server = read('server.js');
  assert.match(server, /portalV4\.weekendState\(now\)/);
  assert.match(server, /portalV4\.bakuClock\(now\)/);
  assert.match(server, /portalTips: portalV4\.PORTAL_TIPS/);
});

test('Portal v4 EJS templates compile', () => {
  for (const file of ['home_portal.ejs', path.join('partials', 'portal_header.ejs'), path.join('partials', 'portal_footer.ejs')]) {
    const source = read('views', file);
    assert.doesNotThrow(() => ejs.compile(source, { filename: path.join(WEB, 'views', file) }), file);
  }
});
