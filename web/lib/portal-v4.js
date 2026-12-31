'use strict';

// Portal v4 read-only helpers: Asia/Baku (GMT+4) clock and the gameplay
// tips shown in the DID YOU KNOW? bar.
// Asia/Baku stays on UTC+4 all year (no daylight saving).

const BAKU_OFFSET_MS = 4 * 60 * 60 * 1000;

// Exact live values from Common.dat / Command.dat (checked 2026-12-28).
const LIVE_RATES = Object.freeze({
  baseExp: 75,
  itemDropRate: 65,
  moneyAmountDropRate: 5000,
  zenMultiplier: 50,
  maxLevel: 400,
  resetLevel: 350,
  resetCostZen: 5000000,
  resetLimit: 20,
  resetPoints: Object.freeze({ DW: 300, DK: 350, FE: 350, MG: 400 })
});

// Real 0.97.57 facts: Command.dat (reset 350 / 5,000,000 Zen / limit 20),
// Common.dat (75x base EXP, 5 points per level, 7 for MG, max Lv. 400,
// MG at Lv. 220), and Sprint 2 MU Helper (F9 master toggle).
const PORTAL_TIPS = Object.freeze([
  'Reset unlocks at Lv. 350 for 5,000,000 Zen, returns your character to Lv. 1, and is capped at 20 resets.',
  'Press F9 to toggle the MU Helper master switch (auto-attack, auto-potion, auto-pickup are opt-in).',
  'Base EXP is 75x from Common.dat (AddExperienceRate_AL0..3=75).',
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

function normalizePlayerQuery(value) {
  return String(value || '').trim().slice(0, 20);
}

function escapeLike(value) {
  return String(value || '').replace(/[\\%_]/g, '\\$&');
}

module.exports = {
  BAKU_OFFSET_MS,
  LIVE_RATES,
  PORTAL_TIPS,
  pad2,
  bakuClock,
  formatCountdown,
  normalizePlayerQuery,
  escapeLike
};
