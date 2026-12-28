'use strict';

// Portal v4 read-only helpers: Asia/Baku (GMT+4) clock, Weekend 100x
// countdown, and the gameplay tips shown in the DID YOU KNOW? bar.
// Asia/Baku stays on UTC+4 all year (no daylight saving).

const BAKU_OFFSET_MS = 4 * 60 * 60 * 1000;
const WEEKEND_WINDOW_LABEL = 'Sat 00:00 - Mon 00:00 GMT+4';

// Real 0.97.57 facts: Command.dat (reset 350 / 5,000,000 Zen / back to Lv. 1),
// Common.dat (5 points per level, 7 for MG, max Lv. 400, MG at Lv. 220),
// and the weekend 100x event.
const PORTAL_TIPS = Object.freeze([
  'Reset unlocks at Lv. 350 for 5,000,000 Zen and returns your character to Lv. 1.',
  'Every class earns 5 stat points per level. Magic Gladiators earn 7.',
  'Weekend 100x raises EXP from 75x to 100x every weekend in Asia/Baku (GMT+4).',
  'Maximum character level is 400; Grand Reset unlocks at Lv. 400.',
  'Magic Gladiators can be created at Lv. 220.'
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

// Weekend 100x runs Saturday 00:00 to Monday 00:00 in Asia/Baku (GMT+4).
function weekendState(now) {
  const current = normalizeNow(now);
  const nowMs = current.getTime();
  const shifted = new Date(nowMs + BAKU_OFFSET_MS);
  const day = shifted.getUTCDay(); // Baku local day: 0 Sunday, 6 Saturday
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth();
  const date = shifted.getUTCDate();
  const active = day === 6 || day === 0;
  const daysUntilTarget = active ? (day === 6 ? 2 : 1) : (6 - day);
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

module.exports = {
  BAKU_OFFSET_MS,
  WEEKEND_WINDOW_LABEL,
  PORTAL_TIPS,
  pad2,
  bakuClock,
  formatCountdown,
  weekendState
};
