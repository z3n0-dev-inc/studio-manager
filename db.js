/**
 * Simple JSON database for Discord <-> PlayFab account links
 * Stores: discordId -> playfabId, playfabId -> discordId
 */

const fs   = require('fs');
const path = require('path');
const config = require('../config/config.js');

const DB_PATH = path.resolve(config.DB_PATH || './data/links.json');
const DATA_DIR = path.dirname(DB_PATH);

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

function load() {
  try {
    if (fs.existsSync(DB_PATH)) {
      return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
    }
  } catch {}
  return { discordToPlayfab: {}, playfabToDiscord: {}, pendingLinks: {} };
}

function save(db) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

// ── LINK MANAGEMENT ───────────────────────────────────────────────────

function linkAccount(discordId, playfabId) {
  const db = load();
  // Remove any old links
  const oldPf = db.discordToPlayfab[discordId];
  if (oldPf) delete db.playfabToDiscord[oldPf];
  const oldDc = db.playfabToDiscord[playfabId];
  if (oldDc) delete db.discordToPlayfab[oldDc];

  db.discordToPlayfab[discordId] = playfabId;
  db.playfabToDiscord[playfabId] = discordId;
  delete db.pendingLinks[discordId];
  save(db);
}

function unlinkAccount(discordId) {
  const db = load();
  const playfabId = db.discordToPlayfab[discordId];
  if (playfabId) delete db.playfabToDiscord[playfabId];
  delete db.discordToPlayfab[discordId];
  save(db);
}

function getPlayfabId(discordId) {
  return load().discordToPlayfab[discordId] || null;
}

function getDiscordId(playfabId) {
  return load().playfabToDiscord[playfabId] || null;
}

function isLinked(discordId) {
  return !!getPlayfabId(discordId);
}

// ── PENDING LINK CODES ────────────────────────────────────────────────
// When a user runs /link, we generate a 6-digit code they enter in-game

function createLinkCode(discordId) {
  const db = load();
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  db.pendingLinks[discordId] = {
    code,
    createdAt: Date.now(),
    expiresAt: Date.now() + 10 * 60 * 1000, // 10 minutes
  };
  save(db);
  return code;
}

function getPendingLink(discordId) {
  const db = load();
  const pending = db.pendingLinks[discordId];
  if (!pending) return null;
  if (Date.now() > pending.expiresAt) {
    delete db.pendingLinks[discordId];
    save(db);
    return null;
  }
  return pending;
}

function verifyLinkCode(discordId, code, playfabId) {
  const db = load();
  const pending = db.pendingLinks[discordId];
  if (!pending) return { success: false, error: 'No pending link. Run /link first.' };
  if (Date.now() > pending.expiresAt) return { success: false, error: 'Code expired. Run /link again.' };
  if (pending.code !== code) return { success: false, error: 'Wrong code.' };
  linkAccount(discordId, playfabId);
  return { success: true };
}

// ── ADMIN: Force link ─────────────────────────────────────────────────

function forceLinkAccount(discordId, playfabId) {
  linkAccount(discordId, playfabId);
}

function getAllLinks() {
  return load().discordToPlayfab;
}

module.exports = {
  linkAccount,
  unlinkAccount,
  getPlayfabId,
  getDiscordId,
  isLinked,
  createLinkCode,
  getPendingLink,
  verifyLinkCode,
  forceLinkAccount,
  getAllLinks,
};
