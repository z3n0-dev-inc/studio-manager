const { EmbedBuilder } = require('discord.js');
const config = require('../config/config.js');

const COLORS = {
  green:  0x2ecc71,
  red:    0xe74c3c,
  blue:   0x3498db,
  gold:   0xf1c40f,
  grey:   0x95a5a6,
  purple: 0x9b59b6,
  dark:   0x23272a,
};

const FOOTER = 'VENOM · Studio Manager';

function isOwner(interaction) {
  const { user, member } = interaction;
  if (config.OWNER_USER_IDS.includes(user.id)) return true;
  if (member && config.OWNER_ROLE_IDS.some(r => member.roles.cache.has(r))) return true;
  return false;
}

function isStaff(interaction) {
  if (isOwner(interaction)) return true;
  const { member } = interaction;
  if (member && config.STAFF_ROLE_IDS.some(r => member.roles.cache.has(r))) return true;
  return false;
}

async function requireStaff(interaction) {
  if (!isStaff(interaction)) {
    await interaction.reply({ embeds: [err('No Permission', 'You need a staff role to use this.')], ephemeral: true });
    return false;
  }
  return true;
}

async function requireOwner(interaction) {
  if (!isOwner(interaction)) {
    await interaction.reply({ embeds: [err('No Permission', 'Only owners can use this.')], ephemeral: true });
    return false;
  }
  return true;
}

// ── EMBED BUILDERS ────────────────────────────────────────────────────

function ok(title, desc, fields = []) {
  const e = new EmbedBuilder()
    .setColor(COLORS.green)
    .setTitle(title)
    .setFooter({ text: FOOTER })
    .setTimestamp();
  if (desc) e.setDescription(desc);
  if (fields.length) e.addFields(fields);
  return e;
}

function err(title, desc) {
  return new EmbedBuilder()
    .setColor(COLORS.red)
    .setTitle(title)
    .setDescription(desc)
    .setFooter({ text: FOOTER })
    .setTimestamp();
}

function info(title, desc, fields = [], color = COLORS.blue) {
  const e = new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .setFooter({ text: FOOTER })
    .setTimestamp();
  if (desc) e.setDescription(desc);
  if (fields.length) e.addFields(fields);
  return e;
}

// ── LOG ───────────────────────────────────────────────────────────────

async function logAction(client, action, detail, mod, target) {
  if (!config.LOG_CHANNEL_ID) return;
  try {
    const ch = await client.channels.fetch(config.LOG_CHANNEL_ID);
    if (!ch) return;
    const colorMap = { BAN: COLORS.red, UNBAN: COLORS.green, GRANT: COLORS.blue, KICK: COLORS.gold, REMOVE_COSMETIC: COLORS.purple, WARN: COLORS.gold };
    await ch.send({ embeds: [
      new EmbedBuilder()
        .setColor(colorMap[action] || COLORS.grey)
        .setTitle(action)
        .addFields(
          { name: 'Target',    value: target,    inline: true },
          { name: 'By',        value: mod,       inline: true },
          { name: 'Detail',    value: detail,    inline: false },
        )
        .setFooter({ text: FOOTER })
        .setTimestamp()
    ]});
  } catch {}
}

// ── DURATION ──────────────────────────────────────────────────────────

function parseDuration(str) {
  if (!str || str.toLowerCase() === 'perm' || str === '0') return 0;
  const m = str.match(/^(\d+)(h|d|w|m)$/i);
  if (!m) return null;
  const n = parseInt(m[1]);
  switch (m[2].toLowerCase()) {
    case 'h': return n;
    case 'd': return n * 24;
    case 'w': return n * 168;
    case 'm': return n * 720;
    default:  return null;
  }
}

function fmtDuration(hours) {
  if (hours === 0) return 'Permanent';
  if (hours < 24) return `${hours}h`;
  if (hours < 168) return `${Math.floor(hours / 24)}d`;
  return `${Math.floor(hours / 168)}w`;
}

module.exports = { COLORS, FOOTER, isOwner, isStaff, requireStaff, requireOwner, ok, err, info, logAction, parseDuration, fmtDuration };
