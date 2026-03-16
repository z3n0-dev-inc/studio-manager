/**
 * Shared utilities — permission checks, embed builders, logging
 */

const { EmbedBuilder } = require('discord.js');
const config = require('../config/config.js');
const { COLORS, FOOTER, PERMISSIONS } = require('./messages.js');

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

/**
 * Ban embed — matches the "✅ Banned" style in the screenshot:
 * bold header, player name + ID, reason, executor line
 */
function banEmbed(displayName, playfabId, duration, reason, executor) {
  const isPerm = duration === 'Permanent';
  const durationText = isPerm ? '∞ Permanent' : duration;

  return new EmbedBuilder()
    .setColor(COLORS.ban)
    .setTitle('✅  Banned')
    .setDescription(
      `Banned user **${displayName}** (\`${playfabId}\`) ${durationText}\n` +
      `**Reason:** ${reason}`
    )
    .setFooter({ text: `Executed by: ${executor.tag} (<@${executor.id}>)` })
    .setTimestamp();
}

/**
 * Profile embed — matches image 3:
 * title = player name, shows PlayFab ID, currency, account created, items, active bans
 */
function profileEmbed(profile, stats, inventory, discordUserId = null) {
  const { PROFILE, STATS } = require('./messages.js');
  const p           = profile?.PlayerProfile;
  const displayName = p?.DisplayName || 'Unknown';
  const playfabId   = profile?.PlayFabId || 'N/A';
  const created     = p?.Created
    ? new Date(p.Created).toISOString().replace('T', ' ').slice(0, 19) + ' UTC'
    : 'Unknown';
  const banned      = p?.BannedUntil && new Date(p.BannedUntil) > new Date();
  const color       = banned ? COLORS.banned_profile : COLORS.profile;

  const e = new EmbedBuilder()
    .setColor(color)
    .setTitle(`📋  Info for ${displayName}`)
    .setFooter({ text: FOOTER })
    .setTimestamp();

  // PlayFab ID
  e.addFields({ name: 'PlayFab ID', value: playfabId, inline: false });

  // Currency (VC)
  const vc = inventory?.VirtualCurrency || {};
  const vcStr = Object.entries(vc).map(([k, v]) => `${v}`).join(', ') || '0';
  e.addFields({ name: 'Currency (GD)', value: vcStr, inline: false });

  // Account created
  e.addFields({ name: 'Account Created', value: created, inline: false });

  // Items from inventory
  const items = (inventory?.Inventory || []).map(i => i.ItemId).filter(Boolean);
  e.addFields({
    name:  'Items',
    value: items.length ? items.join(', ') : 'None',
    inline: false,
  });

  // Active bans
  let banText = 'None';
  if (banned) {
    const bannedUntil = new Date(p.BannedUntil);
    banText = bannedUntil.getFullYear() > 2099
      ? 'Permanent'
      : `Until <t:${Math.floor(bannedUntil.getTime() / 1000)}:F>`;
  }
  e.addFields({ name: 'Active bans', value: banText, inline: false });

  // Linked Discord
  if (discordUserId) {
    e.addFields({ name: 'Discord', value: `<@${discordUserId}>`, inline: false });
  }

  // Stats if available
  if (stats?.Statistics?.length) {
    const statLines = stats.Statistics
      .filter(s => Object.keys(STATS.stat_labels).includes(s.StatisticName))
      .map(s => `${STATS.stat_labels[s.StatisticName]}: ${s.Value.toLocaleString()}`);
    if (statLines.length) {
      e.addFields({ name: '📊 Statistics', value: statLines.join('\n'), inline: false });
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
  if (hours < 168) return `${Math.floor(hours / 24)}d`;
  return `${Math.floor(hours / 168)}w`;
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
  successEmbed, errorEmbed, infoEmbed, profileEmbed, banEmbed,
  logAction, formatDuration, parseDuration,
};
