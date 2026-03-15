/**
 * Z3N0 Bot — Messages & Embeds
 * Edit this file to change what the bot says and how embeds look.
 */

// ── COLORS ────────────────────────────────────────────────────────────
const COLORS = {
  success:        0x57F287,  // discord green
  error:          0xED4245,  // discord red
  info:           0x5865F2,  // discord blurple
  warning:        0xFEE75C,  // yellow
  ban:            0xED4245,
  unban:          0x57F287,
  report:         0xED4245,
  profile:        0x5865F2,
  grant:          0x57F287,
  banned_profile: 0xED4245,
};

// ── FOOTER ────────────────────────────────────────────────────────────
const FOOTER = 'Z3N0 · VENOM Snake';

// ── /link ─────────────────────────────────────────────────────────────
const LINK = {
  success_title: 'Account Linked',
  success_body: (name) => `Linked to **${name}**`,
  success_fields: (name, id) => [
    { name: 'Display Name', value: name,          inline: true },
    { name: 'PlayFab ID',   value: `\`${id}\``,   inline: true },
    { name: 'Next steps',   value: 'Try `/stats`, `/profile`, or `/inventory`', inline: false },
  ],

  not_found_title: 'Not Found',
  not_found_body: (q) => `No account matched \`${q}\`.\n\nMake sure your display name is spelled exactly as it appears in-game, or use your PlayFab ID instead.`,

  already_linked_title: 'Already Linked',
  already_linked_body: 'That PlayFab account is linked to a different Discord user. Contact staff to transfer it.',
};

// ── /profile ──────────────────────────────────────────────────────────
const PROFILE = {
  not_linked_title: 'Not Linked',
  not_linked_body: 'Run `/link <your in-game name>` first.',

  banned_label: 'Banned',
  banned_permanent: 'Permanent',
  banned_until: (ts) => `<t:${ts}:F>`,

  fields: {
    playfab_id:      'PlayFab ID',
    account_created: 'Created',
    last_login:      'Last Seen',
    discord:         'Discord',
    statistics:      'Stats',
  },
};

// ── /stats ────────────────────────────────────────────────────────────
const STATS = {
  not_linked_title: 'Not Linked',
  not_linked_body: 'Run `/link <your in-game name>` first.',

  no_stats_title: 'No Stats',
  no_stats_body: 'No games played yet.',

  embed_title: (name) => `${name}`,

  stat_labels: {
    BestScore:   'Best Score',
    TotalKills:  'Kills',
    GamesPlayed: 'Games',
    WinCount:    'Wins',
    Deaths:      'Deaths',
  },
};

// ── /inventory ────────────────────────────────────────────────────────
const INVENTORY = {
  not_linked_title: 'Not Linked',
  not_linked_body: 'Run `/link <your in-game name>` first.',

  empty_title: 'Empty',
  empty_body: 'No items in inventory.',

  embed_title: (name) => `${name} — Inventory`,
  currency_label: 'Coins',
  items_label: 'Items',
};

// ── /leaderboard ──────────────────────────────────────────────────────
const LEADERBOARD = {
  embed_title: (type) => `Leaderboard · ${type}`,
  empty_body: 'No data yet.',
  footer_suffix: (n) => `Top ${n}`,
};

// ── /pfban ────────────────────────────────────────────────────────────
const BAN = {
  invalid_duration_title: 'Invalid Duration',
  invalid_duration_body: 'Use: `perm` `1h` `12h` `24h` `7d` `30d`',

  not_linked_title: 'Not Linked',
  not_linked_body: "That Discord user hasn't linked their account.",

  not_found_title: 'Not Found',
  not_found_body: (id) => `No player with ID \`${id}\`.`,

  forbidden_title: 'Forbidden',
  forbidden_body: 'You cannot ban an owner.',

  failed_title: 'Ban Failed',
  failed_body: (err) => `\`${err}\``,

  success_title: 'Banned',
  success_body: (name) => `**${name}** has been banned.`,
  success_fields: (id, duration, reason) => [
    { name: 'PlayFab ID', value: `\`${id}\``, inline: true },
    { name: 'Duration',   value: duration,    inline: true },
    { name: 'Reason',     value: reason,      inline: false },
  ],

  log_detail: (name, id, reason, duration) =>
    `**${name}** (\`${id}\`)\n**Reason:** ${reason}\n**Duration:** ${duration}`,
};

// ── /pfunban ──────────────────────────────────────────────────────────
const UNBAN = {
  not_linked_title: 'Not Linked',
  not_linked_body: "That user hasn't linked their account.",

  not_found_title: 'Not Found',
  not_found_body: (id) => `No player with ID \`${id}\`.`,

  not_banned_title: 'Not Banned',
  not_banned_body: (name) => `**${name}** is not currently banned.`,

  failed_title: 'Unban Failed',
  failed_body: (err) => `\`${err}\``,

  success_title: 'Unbanned',
  success_body: (name, id) => `**${name}** (\`${id}\`) has been unbanned.`,
  success_fields: (reason) => [
    { name: 'Reason', value: reason, inline: false },
  ],

  log_detail: (name, id, reason) =>
    `**${name}** (\`${id}\`)\n**Reason:** ${reason}`,
};

// ── /report ───────────────────────────────────────────────────────────
const REPORT = {
  not_linked_title: 'Not Linked',
  not_linked_body: (id) => `<@${id}> hasn't linked yet. Ask them to run \`/link\`, or report by display name.`,

  not_found_title: 'Not Found',
  not_found_body: (name) => `No account matched \`${name}\`. Try their exact display name or PlayFab ID.`,

  fetch_failed_title: 'Error',

  webhook_failed_title: 'Failed',
  webhook_failed_body: (code) => `Webhook returned ${code}. Contact staff directly.`,

  success_title: 'Report Sent',
  success_body: (name) => `Report on **${name}** sent to staff.`,
  success_fields: (reason) => [
    { name: 'Reason',      value: reason,                                         inline: false },
    { name: 'What\'s next', value: 'Staff will review and act. Don\'t abuse this.', inline: false },
  ],

  webhook_title: 'Player Report',
  webhook_footer: 'Z3N0 · VENOM Snake',
  webhook_fields: {
    reported_player: 'Player',
    role:            'Role',
    banned:          'Banned',
    playfab_id:      'PlayFab ID',
    discord:         'Discord',
    account_created: 'Created',
    last_login:      'Last Seen',
    best_score:      'Best Score',
    total_kills:     'Kills',
    games_played:    'Games',
    coins:           'Coins',
    prior_warnings:  'Warnings',
    reason:          'Reason',
    reported_by:     'Reported by',
    source:          'Server',
  },
};

// ── /grantitem ────────────────────────────────────────────────────────
const GRANT = {
  not_linked_title: 'Not Linked',
  not_linked_body: "User hasn't linked their account.",

  not_found_title: 'Not Found',
  not_found_body: (name) => `No player matched \`${name}\`.`,

  failed_title: 'Failed',

  success_title: 'Item Granted',
  success_body: (item, name) => `\`${item}\` → **${name}**`,

  log_detail: (name, item) => `**${name}** received \`${item}\``,
};

// ── /help ─────────────────────────────────────────────────────────────
const HELP = {
  embed_title: 'Z3N0 Bot',
  embed_description: 'Discord × PlayFab for VENOM Snake\n\u200b',

  player_section_title: 'Player',
  player_commands: [
    '`/link` — Link your Discord to PlayFab',
    '`/profile` — View your profile',
    '`/stats` — Kills, score, games',
    '`/inventory` — Items & coins',
    '`/leaderboard` — Top players',
    '`/report` — Report a player',
  ],

  staff_section_title: 'Staff',
  staff_commands: [
    '`/pfban` — Ban a player',
    '`/pfunban` — Unban a player',
  ],

  owner_section_title: 'Owner',
  owner_commands: [
    '`/grantitem` — Grant an item',
  ],

  duration_help: '**Ban durations:** `perm` `1h` `12h` `24h` `7d` `30d`',
  target_help: '`@Discord`, display name, or PlayFab ID',
};

// ── PERMISSION ERRORS ─────────────────────────────────────────────────
const PERMISSIONS = {
  staff_required_title: 'No Permission',
  staff_required_body: 'Staff role required.',

  owner_required_title: 'No Permission',
  owner_required_body: 'Owner only.',
};

module.exports = { COLORS, FOOTER, LINK, PROFILE, STATS, INVENTORY, LEADERBOARD, BAN, UNBAN, REPORT, GRANT, HELP, PERMISSIONS };
