/**
 * Shared utilities — permission checks, embed builders, logging
 * Text/colors live in messages.js — edit that file, not this one
 */

const { EmbedBuilder } = require('discord.js');
const config = require('../config/config.js');
const { COLORS, FOOTER, PERMISSIONS } = require('./messages.js');

// Re-export COLORS so other files can use utils.COLORS as before
module.exports.COLORS = COLORS;

// ── PERMISSION CHECKS ─────────────────────────────────────────────────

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
    await interaction.reply({
      embeds: [errorEmbed(PERMISSIONS.staff_required_title, PERMISSIONS.staff_required_body)],
      ephemeral: true,
    });
    return false;
  }
  return true;
}

async function requireOwner(interaction) {
  if (!isOwner(interaction)) {
    await interaction.reply({
      embeds: [errorEmbed(PERMISSIONS.owner_required_title, PERMISSIONS.owner_required_body)],
      ephemeral: true,
    });
    return false;
  }
  return true;
}

// ── EMBED BUILDERS ────────────────────────────────────────────────────

function successEmbed(title, description, fields = []) {
  const e = new EmbedBuilder()
    .setColor(COLORS.success)
    .setTitle(`✅  ${title}`)
    .setFooter({ text: FOOTER })
    .setTimestamp();
  if (description) e.setDescription(description);
  if (fields.length) e.addFields(fields);
  return e;
}

function errorEmbed(title, description) {
  return new EmbedBuilder()
    .setColor(COLORS.error)
    .setTitle(`❌  ${title}`)
    .setDescription(description)
    .setFooter({ text: FOOTER })
    .setTimestamp();
}

function infoEmbed(title, description, fields = [], color = COLORS.info) {
  const e = new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .setFooter({ text: FOOTER })
    .setTimestamp();
  if (description) e.setDescription(description);
  if (fields.length) e.addFields(fields);
  return e;
}

function profileEmbed(profile, stats, discordUser = null) {
  const { PROFILE } = require('./messages.js');
  const p = profile.PlayerProfile;
  const displayName = p?.DisplayName || 'Unknown';
  const created     = p?.Created ? new Date(p.Created).toLocaleDateString() : 'Unknown';
  const lastLogin   = p?.LastLogin ? `<t:${Math.floor(new Date(p.LastLogin).getTime()/1000)}:R>` : 'Unknown';
  const banned      = p?.BannedUntil && new Date(p.BannedUntil) > new Date();
  const color       = banned ? COLORS.banned_profile : COLORS.profile;

  const e = new EmbedBuilder()
    .setColor(color)
    .setTitle(`👤  ${displayName}`)
    .setFooter({ text: FOOTER })
    .setTimestamp();

  if (banned) {
    const bannedUntil = new Date(p.BannedUntil);
    const banText = bannedUntil.getFullYear() > 2099
      ? PROFILE.banned_permanent
      : PROFILE.banned_until(Math.floor(bannedUntil.getTime()/1000));
    e.addFields({ name: PROFILE.banned_label, value: banText, inline: false });
  }

  const infoFields = [
    { name: PROFILE.fields.playfab_id,      value: `\`${profile.PlayFabId || 'N/A'}\``, inline: true },
    { name: PROFILE.fields.account_created, value: created,                              inline: true },
    { name: PROFILE.fields.last_login,      value: lastLogin,                            inline: true },
  ];
  if (discordUser) {
    infoFields.push({ name: PROFILE.fields.discord, value: `<@${discordUser}>`, inline: true });
  }
  e.addFields(infoFields);

  if (stats?.Statistics?.length) {
    const { STATS } = require('./messages.js');
    const statLines = stats.Statistics
      .filter(s => Object.keys(STATS.stat_labels).includes(s.StatisticName))
      .map(s => `**${STATS.stat_labels[s.StatisticName] || s.StatisticName}:** ${s.Value.toLocaleString()}`);
    if (statLines.length) {
      e.addFields({ name: PROFILE.fields.statistics, value: statLines.join('\n'), inline: false });
    }
  }

  return e;
}

// ── MOD LOG ───────────────────────────────────────────────────────────

async function logAction(client, action, details, moderator, target) {
  const logChannelId = config.LOG_CHANNEL_ID;
  if (!logChannelId) return;

  try {
    const channel = await client.channels.fetch(logChannelId);
    if (!channel) return;

    const actionColors = {
      BAN:    COLORS.ban,
      UNBAN:  COLORS.unban,
      GRANT:  COLORS.grant,
      REPORT: COLORS.report,
      WARN:   COLORS.warning,
    };

    const e = new EmbedBuilder()
      .setColor(actionColors[action] || COLORS.info)
      .setTitle(`🔨  ${action}`)
      .addFields(
        { name: 'Target',    value: target,    inline: true },
        { name: 'Moderator', value: moderator, inline: true },
        { name: 'Details',   value: details,   inline: false },
      )
      .setFooter({ text: FOOTER })
      .setTimestamp();

    await channel.send({ embeds: [e] });
  } catch {}
}

// ── MISC HELPERS ──────────────────────────────────────────────────────

function formatDuration(hours) {
  if (hours === 0) return 'Permanent';
  if (hours < 24) return `${hours}h`;
  if (hours < 168) return `${Math.floor(hours/24)}d`;
  return `${Math.floor(hours/168)}w`;
}

function parseDuration(str) {
  if (!str || str.toLowerCase() === 'perm' || str === '0') return 0;
  const match = str.match(/^(\d+)(h|d|w|m)$/i);
  if (!match) return null;
  const [, num, unit] = match;
  const n = parseInt(num);
  switch (unit.toLowerCase()) {
    case 'h': return n;
    case 'd': return n * 24;
    case 'w': return n * 168;
    case 'm': return n * 720;
    default:  return null;
  }
}

module.exports = {
  COLORS, isOwner, isStaff, requireStaff, requireOwner,
  successEmbed, errorEmbed, infoEmbed, profileEmbed,
  logAction, formatDuration, parseDuration,
};
