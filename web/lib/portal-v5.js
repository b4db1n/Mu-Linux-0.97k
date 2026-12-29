'use strict';

// Portal v5 (A+C hybrid) read-only helpers. Reuses the verified Portal v4
// rates/clock helpers and adds class profiles, timeline, reset math, strict
// character validation, public character projection, and the 0.97k inventory
// equipment decoder.

const portalV4 = require('./portal-v4');
const portalTools = require('../public/js/portal-tools');

const DISCORD_INVITE = 'https://discord.gg/ndh9aMhT9a';
const CHARACTER_NAME_RE = /^[A-Za-z0-9_]{4,10}$/;
const INVENTORY_STRIDE_BYTES = 10;
const INVENTORY_EQUIP_SLOTS = 12;
const INVENTORY_TOTAL_SLOTS = 76;

// In-game equipment order, verified against web/public/js/inventory-editor.js:
// 12 equipment slots at offset 0..11, then 64 bag slots (760 bytes total).
const EQUIP_SLOTS = Object.freeze([
  { index: 0, key: 'weapon', label: 'Weapon' },
  { index: 1, key: 'shield', label: 'Shield' },
  { index: 2, key: 'helm', label: 'Helm' },
  { index: 3, key: 'armor', label: 'Armor' },
  { index: 4, key: 'pants', label: 'Pants' },
  { index: 5, key: 'gloves', label: 'Gloves' },
  { index: 6, key: 'boots', label: 'Boots' },
  { index: 7, key: 'wings', label: 'Wings' },
  { index: 8, key: 'pet', label: 'Pet' },
  { index: 9, key: 'pendant', label: 'Pendant' },
  { index: 10, key: 'ring1', label: 'Ring 1' },
  { index: 11, key: 'ring2', label: 'Ring 2' }
]);

const CLASS_PROFILES = Object.freeze([
  {
    key: 'DW',
    name: 'Dark Wizard',
    icon: '/assets/images/classes/dw.svg',
    role: 'Elemental caster — ranged area damage and crowd control.',
    primaryStats: 'Energy (ENE)',
    startingMap: 'Lorencia',
    levelPoints: 5,
    resetPoints: portalV4.LIVE_RATES.resetPoints.DW
  },
  {
    key: 'DK',
    name: 'Dark Knight',
    icon: '/assets/images/classes/dk.svg',
    role: 'Melee bruiser — durable frontline damage.',
    primaryStats: 'Strength (STR)',
    startingMap: 'Lorencia',
    levelPoints: 5,
    resetPoints: portalV4.LIVE_RATES.resetPoints.DK
  },
  {
    key: 'FE',
    name: 'Fairy Elf',
    icon: '/assets/images/classes/elf.svg',
    role: 'Agility ranged — bows, crossbows, and party buffs.',
    primaryStats: 'Agility (AGI)',
    startingMap: 'Noria',
    levelPoints: 5,
    resetPoints: portalV4.LIVE_RATES.resetPoints.FE
  },
  {
    key: 'MG',
    name: 'Magic Gladiator',
    icon: '/assets/images/classes/mg.svg',
    role: 'Hybrid spellsword — melee and magic damage.',
    primaryStats: 'Strength (STR) + Energy (ENE)',
    startingMap: 'Lorencia',
    levelPoints: 7,
    unlockNote: 'Creatable at Lv. 220',
    resetPoints: portalV4.LIVE_RATES.resetPoints.MG
  }
]);

// Real milestones only: base 0.97k, Linux/WebGPU port, applied Vanilla+
// balance, Sprint 2 MU Helper (F9), and the rebuilt /play/game/ WASM client.
const PATCH_TIMELINE = Object.freeze([
  {
    id: '097k',
    tag: '0.97k',
    title: 'Classic foundation',
    text: 'The original 0.97k world, items, and ruleset form the realm baseline.'
  },
  {
    id: 'linux-webgpu',
    tag: 'Linux + WebGPU',
    title: 'Native port',
    text: '0.97k server tools and GameServer run natively on Linux; the browser client renders with WebGPU.'
  },
  {
    id: 'vanilla-plus',
    tag: 'Vanilla+',
    title: 'Fair, readable balance',
    text: '75x base EXP (100x weekend), ItemDropRate=65, reset at Lv. 350 for 5,000,000 Zen, cap 20.'
  },
  {
    id: 'mu-helper',
    tag: 'Sprint 2 · MU Helper',
    title: 'F9 master toggle',
    text: 'Opt-in auto-attack, auto-potion, and auto-pickup controlled by the MU Helper.'
  },
  {
    id: 'wasm-client',
    tag: '0.97.57 · /play/game/',
    title: 'WASM web client',
    text: 'Rebuilt WebAssembly client served at /play/game/ for instant in-browser play.'
  }
]);

function validateCharacterName(value) {
  return typeof value === 'string' && CHARACTER_NAME_RE.test(value);
}

function safeCharacterLabel(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_]{1,10}$/.test(value) ? value : '';
}

function toBuffer(value) {
  if (Buffer.isBuffer(value)) return value;
  if (value instanceof Uint8Array) return Buffer.from(value.buffer, value.byteOffset, value.byteLength);
  if (Array.isArray(value)) return Buffer.from(value);
  return null;
}

function isEmptyInventoryItem(bytes) {
  return bytes[0] === 0xff && (bytes[7] & 0x80) === 0x80 && (bytes[9] & 0xf0) === 0xf0;
}

// Exact 0.97k item slot decoding verified against
// web/public/js/inventory-editor.js and web/server.js (760-byte inventory).
function parseInventory(value, itemDefsMap) {
  const buffer = toBuffer(value);
  const slots = EQUIP_SLOTS.map((slot) => ({ ...slot, empty: true, item: null }));
  if (!buffer || buffer.length < INVENTORY_EQUIP_SLOTS * INVENTORY_STRIDE_BYTES) {
    return { available: false, slots };
  }
  for (let slotIndex = 0; slotIndex < INVENTORY_EQUIP_SLOTS; slotIndex += 1) {
    const offset = slotIndex * INVENTORY_STRIDE_BYTES;
    const bytes = buffer.subarray(offset, offset + INVENTORY_STRIDE_BYTES);
    if (isEmptyInventoryItem(bytes)) continue;
    const itemIndex = bytes[0] | ((bytes[9] & 0xf0) * 32) | ((bytes[7] & 0x80) * 2);
    const section = Math.floor(itemIndex / 32);
    const index = itemIndex % 32;
    const def = itemDefsMap && typeof itemDefsMap.get === 'function'
      ? itemDefsMap.get(section + ':' + index)
      : null;
    let item;
    if (def && def.name) {
      item = {
        known: true,
        section,
        index,
        name: String(def.name),
        level: (bytes[1] >> 3) & 15,
        add: (bytes[1] & 3) + ((bytes[7] & 0x40) ? 4 : 0),
        skill: (bytes[1] & 0x80) ? 1 : 0,
        luck: (bytes[1] & 0x04) ? 1 : 0,
        excellent: bytes[7] & 0x3f,
        icon: '/assets/items/' + section + '/' + index + '.jpg'
      };
    } else {
      item = { known: false, section, index };
    }
    slots[slotIndex] = { ...slots[slotIndex], empty: false, item };
  }
  return { available: true, slots };
}

function statBars(source) {
  const values = {
    STR: Math.max(0, Number(source && source.strength) || 0),
    AGI: Math.max(0, Number(source && source.dexterity) || 0),
    VIT: Math.max(0, Number(source && source.vitality) || 0),
    ENE: Math.max(0, Number(source && source.energy) || 0)
  };
  const labels = { STR: 'Strength', AGI: 'Agility', VIT: 'Vitality', ENE: 'Energy' };
  const max = Math.max(1, values.STR, values.AGI, values.VIT, values.ENE);
  return ['STR', 'AGI', 'VIT', 'ENE'].map((key) => ({
    key,
    label: labels[key],
    value: values[key],
    pct: Math.round((values[key] / max) * 100)
  }));
}

// Allowlist projection: never expose AccountID, email, IP, tokens, raw
// inventory, or any other private row field to the public profile view.
function buildPublicCharacter(row, options) {
  if (!row || typeof row !== 'object') return null;
  const opts = options || {};
  const getClassName = typeof opts.getClassName === 'function' ? opts.getClassName : (value) => String(value);
  const getClassIcon = typeof opts.getClassIcon === 'function' ? opts.getClassIcon : () => '/assets/images/classes/unknown.svg';
  const getMapName = typeof opts.getMapName === 'function' ? opts.getMapName : (value) => String(value);
  const isOnline = typeof opts.isCharacterPlaying === 'function'
    ? !!opts.isCharacterPlaying(row.ConnectStat, row.GameIDC, row.Name)
    : Number(row.ConnectStat) === 1;
  return {
    name: String(row.Name || ''),
    className: getClassName(row.Class),
    classIcon: getClassIcon(row.Class),
    level: Math.max(0, Number(row.cLevel) || 0),
    resets: Math.max(0, Number(row.ResetCount) || 0),
    grandResets: Math.max(0, Number(row.GrandResetCount) || 0),
    resetCap: portalV4.LIVE_RATES.resetLimit,
    guildName: String(row.GuildName || ''),
    mapName: getMapName(row.MapNumber),
    isOnline,
    stats: statBars({
      strength: row.Strength,
      dexterity: row.Dexterity,
      vitality: row.Vitality,
      energy: row.Energy
    }),
    equipment: parseInventory(row.Inventory, opts.itemDefsMap)
  };
}

module.exports = {
  DISCORD_INVITE,
  CHARACTER_NAME_RE,
  INVENTORY_STRIDE_BYTES,
  INVENTORY_EQUIP_SLOTS,
  INVENTORY_TOTAL_SLOTS,
  EQUIP_SLOTS,
  CLASS_PROFILES,
  PATCH_TIMELINE,
  validateCharacterName,
  safeCharacterLabel,
  parseInventory,
  statBars,
  buildPublicCharacter,
  calcReset: portalTools.calcReset,
  formatNumber: portalTools.formatNumber,
  LIVE_RATES: portalV4.LIVE_RATES
};
