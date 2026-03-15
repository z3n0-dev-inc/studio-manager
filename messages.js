/**
 * ╔══════════════════════════════════════════════════════════════╗
 * ║              Z3N0 BOT — MESSAGES & EMBEDS                   ║
 * ║                                                              ║
 * ║  Edit this file to change what the bot says and how         ║
 * ║  embeds look. No need to touch any other files.             ║
 * ║                                                              ║
 * ║  COLORS: use hex codes → https://www.color-hex.com          ║
 * ║  EMOJI:  just paste any emoji directly into the strings     ║
 * ╚══════════════════════════════════════════════════════════════╝
 */

// ── COLORS ────────────────────────────────────────────────────────────
// These are used across all embeds. Change them to match your brand.
const COLORS = {
  success:  0x00ff88,   // Green  — used for success messages
  error:    0xff2244,   // Red    — used for errors
  info:     0x3a9aee,   // Blue   — used for info/neutral messages
  warning:  0xe8c832,   // Gold   — used for warnings
  ban:      0xff2244,   // Red    — used for ban log embeds
  unban:    0x00ff88,   // Green  — used for unban log embeds
  report:   0xff2244,   // Red    — used for report embeds
  profile:  0x3a9aee,   // Blue   — used for profile embeds
  grant:    0x3a9aee,   // Blue   — used for item grant log embeds
  banned_profile: 0xff2244, // Red — profile embed when player is banned
};

// ── FOOTER TEXT ───────────────────────────────────────────────────────
// Shown at the bottom of embeds
const FOOTER = 'Z3N0 Bot • VENOM Snake';

// ── /link COMMAND ─────────────────────────────────────────────────────
const LINK = {
  // Success — shown when account is linked
  success_title: 'Account Linked!',
  success_body: (displayName) => `Your Discord is now linked to **${displayName}**.`,
  success_fields: (displayName, playfabId) => [
    { name: '🎮 In-game Name', value: displayName,         inline: true },
    { name: '🆔 PlayFab ID',   value: `\`${playfabId}\``, inline: true },
    { name: "✅ What's next",  value: 'Use `/stats`, `/profile`, `/inventory` without entering your ID every time!', inline: false },
  ],

  // Error — account not found
  not_found_title: 'Account Not Found',
  not_found_body: (query) => `Couldn't find a PlayFab account matching **${query}**.

**Try:**
• Your exact in-game display name (case-sensitive)
• Your 16-character PlayFab ID (find it in-game on your profile card)`,

  // Error — already linked to someone else
  already_linked_title: 'Already Linked',
  already_linked_body: 'This PlayFab account is already linked to a different Discord account. Contact staff to transfer it.',
};

// ── /profile COMMAND ──────────────────────────────────────────────────
const PROFILE = {
  not_linked_title: 'Not Linked',
  not_linked_body: "You haven't linked your account yet. Use `/link <your in-game name>` to get started.",

  banned_label: '🔴 BANNED',
  banned_permanent: 'Permanent',
  banned_until: (timestamp) => `Until <t:${timestamp}:F>`,

  fields: {
    playfab_id:      '📋 PlayFab ID',
    account_created: '📅 Account Created',
    last_login:      '🕐 Last Login',
    discord:         '💬 Discord',
    statistics:      '📊 Statistics',
  },
};

// ── /stats COMMAND ────────────────────────────────────────────────────
const STATS = {
  not_linked_title: 'Not Linked',
  not_linked_body: "Link your account first with `/link <your in-game name>`.",

  no_stats_title: 'No Stats Yet',
  no_stats_body: "This player hasn't played any games yet.",

  embed_title: (name) => `📊 Stats — ${name}`,

  // Stat display names — change these labels if your PlayFab stat names differ
  stat_labels: {
    BestScore:   '🏆 Best Score',
    TotalKills:  '💀 Total Kills',
    GamesPlayed: '🎮 Games Played',
    WinCount:    '🥇 Wins',
    Deaths:      '💀 Deaths',
  },
};

// ── /inventory COMMAND ────────────────────────────────────────────────
const INVENTORY = {
  not_linked_title: 'Not Linked',
  not_linked_body: "Link your account first with `/link <your in-game name>`.",

  empty_title: 'Empty Inventory',
  empty_body: "This player has no items.",

  embed_title: (name) => `🎒 Inventory — ${name}`,
  currency_label: '🪙 Coins',
  items_label: '📦 Items',
};

// ── /leaderboard COMMAND ──────────────────────────────────────────────
const LEADERBOARD = {
  embed_title: (type) => `🏆 Leaderboard — ${type}`,
  empty_body: 'No players on the leaderboard yet.',
  footer_suffix: (count) => `Top ${count} players`,
};

// ── /pfban COMMAND ────────────────────────────────────────────────────
const BAN = {
  // Error messages
  invalid_duration_title: 'Invalid Duration',
  invalid_duration_body: 'Use: `perm`, `1h`, `12h`, `24h`, `7d`, `30d`',

  not_linked_title: 'Not Linked',
  not_linked_body: "That Discord user hasn't linked their account.",

  not_found_title: 'Player Not Found',
  not_found_body: (id) => `No player found with ID \`${id}\`.`,

  forbidden_title: 'Forbidden',
  forbidden_body: 'You cannot ban an owner.',

  failed_title: 'Ban Failed',
  failed_body: (err) => `PlayFab returned an error:\n\`${err}\``,

  // Success
  success_title: 'Player Banned',
  success_body: (name) => `**${name}** has been banned from the game.`,
  success_fields: (playfabId, duration, reason) => [
    { name: '📋 PlayFab ID', value: `\`${playfabId}\``, inline: true },
    { name: '⏱️ Duration',   value: duration,           inline: true },
    { name: '📝 Reason',     value: reason,             inline: false },
  ],

  // Log message posted to your mod channel
  log_detail: (name, id, reason, duration) =>
    `**Player:** ${name} (\`${id}\`)\n**Reason:** ${reason}\n**Duration:** ${duration}`,
};

// ── /pfunban COMMAND ──────────────────────────────────────────────────
const UNBAN = {
  not_linked_title: 'Not Linked',
  not_linked_body: "That user hasn't linked their account.",

  not_found_title: 'Not Found',
  not_found_body: (id) => `No player found with ID \`${id}\`.`,

  not_banned_title: 'Not Banned',
  not_banned_body: (name) => `**${name}** doesn't appear to be currently banned.`,

  failed_title: 'Unban Failed',
  failed_body: (err) => `PlayFab error: \`${err}\``,

  success_title: 'Player Unbanned',
  success_body: (name, id) => `**${name}** (\`${id}\`) has been unbanned.`,
  success_fields: (reason) => [
    { name: '📝 Reason', value: reason, inline: false },
  ],

  log_detail: (name, id, reason) =>
    `**Player:** ${name} (\`${id}\`)\n**Reason:** ${reason}`,
};

// ── /report COMMAND ───────────────────────────────────────────────────
const REPORT = {
  // Error messages
  not_linked_title: 'Not Linked',
  not_linked_body: (id) => `<@${id}> hasn't linked their account. Ask them to run \`/link\` first, or report by their in-game name.`,

  not_found_title: 'Player Not Found',
  not_found_body: (name) => `Couldn't find PlayFab account: **${name}**\n\nTry their exact in-game name or PlayFab ID.`,

  fetch_failed_title: 'Fetch Failed',

  webhook_failed_title: 'Report Failed',
  webhook_failed_body: (code) => `Couldn't send report (status ${code}). Contact a staff member directly.`,

  // Success — shown to the person who reported
  success_title: 'Report Sent',
  success_body: (name) => `Your report about **${name}** has been sent to the moderation team.`,
  success_fields: (reason) => [
    { name: '📝 Reason',          value: reason,                                                              inline: false },
    { name: '⏱️ What Happens Next', value: "Staff will review your report and take appropriate action. Please don't abuse this system.", inline: false },
  ],

  // The embed that gets sent to your report webhook channel
  webhook_title: '🚨  Player Report',
  webhook_footer: 'VENOM Snake Bot Report',
  webhook_fields: {
    reported_player:  '🎯 Reported Player',
    role:             '🎭 Role',
    banned:           '🔴 Banned',
    playfab_id:       '🆔 PlayFab ID',
    discord:          '💬 Discord',
    account_created:  '📅 Account Created',
    last_login:       '🕐 Last Login',
    best_score:       '🏆 Best Score',
    total_kills:      '💀 Total Kills',
    games_played:     '🎮 Games Played',
    coins:            '🪙 Coins',
    prior_warnings:   '⚠️ Prior Warnings',
    reason:           '📝 Reason',
    reported_by:      '👤 Reported by',
    source:           '📍 Source',
  },
};

// ── /grantitem COMMAND ────────────────────────────────────────────────
const GRANT = {
  not_linked_title: 'Not Linked',
  not_linked_body: "User hasn't linked their account.",

  not_found_title: 'Not Found',
  not_found_body: (name) => `Couldn't find player: ${name}`,

  no_permission_title: 'No Permission',
  no_permission_body: 'Only owners can use this command.',

  failed_title: 'Grant Failed',

  success_title: 'Item Granted',
  success_body: (item, name) => `\`${item}\` → **${name}**`,

  log_detail: (name, item) => `**${name}** received item \`${item}\``,
};

// ── /help COMMAND ─────────────────────────────────────────────────────
const HELP = {
  embed_title: 'Z3N0 Bot — Commands',
  embed_description: '**Discord × PlayFab integration for VENOM Snake**\n\u200b',

  // Section shown to all users
  player_section_title: '👤 Your Account',
  player_commands: [
    '`/link <id_or_username>` — Link Discord to your PlayFab account',
    '`/profile` — View your game profile',
    '`/stats` — Score, kills, rank, coins',
    '`/inventory` — Items and currency',
    '`/leaderboard [type]` — Top players by score/kills/games',
    '`/report <player> <reason>` — Report a player to staff',
  ],

  // Section shown to staff only
  staff_section_title: '🛡️ Staff',
  staff_commands: [
    '`/pfban <target> <reason> [duration]` — Ban in-game via PlayFab',
    '`/pfunban <target>` — Remove a ban',
  ],

  // Section shown to owners only
  owner_section_title: '👑 Owner',
  owner_commands: [
    '`/grantitem <target> <item_id>` — Grant a catalog item',
  ],

  // Footer notes
  duration_help: '**Duration format for bans:** `perm` `1h` `12h` `24h` `7d` `30d`',
  target_help:   '`@DiscordUser` (if linked) or PlayFab ID or in-game name',
};

// ── PERMISSION ERRORS (used across all commands) ──────────────────────
const PERMISSIONS = {
  staff_required_title: 'No Permission',
  staff_required_body: 'You need a staff role to use this command.',

  owner_required_title: 'No Permission',
  owner_required_body: 'Only owners can use this command.',
};

module.exports = { COLORS, FOOTER, LINK, PROFILE, STATS, INVENTORY, LEADERBOARD, BAN, UNBAN, REPORT, GRANT, HELP, PERMISSIONS };
