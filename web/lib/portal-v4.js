'use strict';

// Portal v4 read-only helpers: Asia/Baku (GMT+4) clock, Weekend 100x
// countdown, and the gameplay tips shown in the DID YOU KNOW? bar.
// Asia/Baku stays on UTC+4 all year (no daylight saving).

const BAKU_OFFSET_MS = 4 * 60 * 60 * 1000;
const WEEKEND_WINDOW_LABEL = 'Fri 00:00 - Mon 00:00 GMT+4';

// Exact live values from Common.dat / Command.dat (checked 2026-12-28).
const LIVE_RATES = Object.freeze({
  baseExp: 75,
  weekendExp: 100,
  itemDropRate: 65,
  moneyAmountDropRate: 5000,
  zenMultiplier: 50,
  maxLevel: 400,
  resetLevel: 350,
  resetCostZen: 5000000,
  resetLimit: 20,
  resetPoints: Object.freeze({ DW: 300, DK: 350, FE: 350, MG: 400 }),
  weekendWindow: WEEKEND_WINDOW_LABEL
});

// Real 0.97.57 facts: Command.dat (reset 350 / 5,000,000 Zen / limit 20),
// Common.dat (5 points per level, 7 for MG, max Lv. 400, MG at Lv. 220),
// Sprint 2 MU Helper (F9 master toggle), and Weekend 100x (Fri 00:00 - Mon 00:00 GMT+4).
const PORTAL_TIPS = Object.freeze([
  'Reset unlocks at Lv. 350 for 5,000,000 Zen, returns your character to Lv. 1, and is capped at 20 resets.',
  'Press F9 to toggle the MU Helper master switch (auto-attack, auto-potion, auto-pickup are opt-in).',
  'Weekend 100x raises EXP from 75x to 100x from Friday 00:00 to Monday 00:00 Asia/Baku (GMT+4).',
  'Every class earns 5 stat points per level. Magic Gladiators earn 7.',
  'Maximum character level is 400; Magic Gladiators can be created at Lv. 220.',
  'Item drop rate is ItemDropRate=65; Zen drop amount is 50x base (MoneyAmountDropRate=5000).'
]);

function pad2(value) {
  return value < 10 ? '0' + value : String(value);
}

function normalizeNow(now) {
  if (now instanceof Date && !Number.isNaN(now.getTime())) return now;
  return new Date();
}

function bakuClock(now) {
  const shifted = new Date(normalizeNow(now).getTime() + BAKU_OFFSET_MS);
  return pad2(shifted.getUTCHours()) + ':' + pad2(shifted.getUTCMinutes()) + ':' + pad2(shifted.getUTCSeconds());
}

function formatCountdown(totalSeconds) {
  const total = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const clock = pad2(hours) + ':' + pad2(minutes) + ':' + pad2(seconds);
  return days > 0 ? days + 'd ' + clock : clock;
}

// Weekend 100x runs Friday 00:00 to Monday 00:00 in Asia/Baku (GMT+4).
function weekendState(now) {
  const current = normalizeNow(now);
  const nowMs = current.getTime();
  const shifted = new Date(nowMs + BAKU_OFFSET_MS);
  const day = shifted.getUTCDay(); // Baku local day: 0 Sunday, 1 Monday ... 5 Friday, 6 Saturday
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth();
  const date = shifted.getUTCDate();
  const active = day === 5 || day === 6 || day === 0;
  const daysUntilTarget = active ? (day === 5 ? 3 : day === 6 ? 2 : 1) : (5 - day + 7) % 7;
  const targetMs = Date.UTC(year, month, date + daysUntilTarget, 0, 0, 0) - BAKU_OFFSET_MS;
  const remainingSeconds = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  return {
    active,
    targetAt: new Date(targetMs).toISOString(),
    remainingSeconds,
    remainingLabel: formatCountdown(remainingSeconds),
    stateLabel: active ? 'ACTIVE · ENDS IN' : 'STARTS IN',
    windowLabel: WEEKEND_WINDOW_LABEL
  };
}

function normalizePlayerQuery(value) {
  return String(value || '').trim().slice(0, 20);
}

function escapeLike(value) {
  return String(value || '').replace(/[\\%_]/g, '\\$&');
}

module.exports = {
  BAKU_OFFSET_MS,
  WEEKEND_WINDOW_LABEL,
  LIVE_RATES,
  PORTAL_TIPS,
  pad2,
  bakuClock,
  formatCountdown,
  weekendState,
  normalizePlayerQuery,
  escapeLike
};
