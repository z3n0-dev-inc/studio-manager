const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../db.js');
const pf = require('../playfab.js');
const { COLORS, FOOTER, err, requireStaff } = require('../utils.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('force_player_info')
    .setDescription('Show player info for any linked account (mod only)')
    .addUserOption(o => o.setName('user').setDescription('Discord user').setRequired(false))
    .addStringOption(o => o.setName('target').setDescription('PlayFab ID or in-game name').setRequired(false)),

  async execute(interaction) {
    if (!await requireStaff(interaction)) return;
    await interaction.deferReply({ ephemeral: true });

    const targetUser = interaction.options.getUser('user');
    const targetStr  = interaction.options.getString('target');

    let pfId;
    if (targetUser) {
      pfId = db.getPlayfabId(targetUser.id);
      if (!pfId) return interaction.editReply({ embeds: [err('Not Linked', `<@${targetUser.id}> has no linked account.`)] });
    } else if (targetStr) {
      const resolved = await pf.resolvePlayer(targetStr);
      if (!resolved) return interaction.editReply({ embeds: [err('Not Found', `No account found for **${targetStr}**.`)] });
      pfId = resolved.playfabId;
    } else {
      return interaction.editReply({ embeds: [err('Missing Target', 'Provide a user or target.')] });
    }

    let profile, stats, inventory;
    try {
      [profile, stats, inventory] = await Promise.all([
        pf.getPlayerProfile(pfId),
        pf.getPlayerStats(pfId).catch(() => null),
        pf.getPlayerInventory(pfId).catch(() => null),
      ]);
    } catch (e) {
      return interaction.editReply({ embeds: [err('Error', e.message)] });
    }

    const p           = profile?.PlayerProfile;
    const displayName = p?.DisplayName || pfId;
    const created     = p?.Created ? new Date(p.Created).toISOString().slice(0, 10) : 'Unknown';
    const lastLogin   = p?.LastLogin ? `<t:${Math.floor(new Date(p.LastLogin).getTime()/1000)}:R>` : 'Unknown';
    const banned      = p?.BannedUntil && new Date(p.BannedUntil) > new Date();
    const linkedDc    = db.getDiscordId(pfId);

    const vc    = inventory?.VirtualCurrency || {};
    const coins = Object.values(vc)[0] ?? 0;
    const items = (inventory?.Inventory || []).map(i => i.ItemId);

    const statMap = {};
    for (const s of (stats?.Statistics || [])) statMap[s.StatisticName] = s.Value;

    const embed = new EmbedBuilder()
      .setColor(banned ? COLORS.red : COLORS.blue)
      .setTitle(`${displayName}`)
      .setFooter({ text: `PlayFab ID: ${pfId} • ${FOOTER}` })
      .setTimestamp()
      .addFields(
        { name: 'Discord',         value: linkedDc ? `<@${linkedDc}>` : 'Not linked', inline: true },
        { name: 'Account Created', value: created,                                     inline: true },
        { name: 'Last Login',      value: lastLogin,                                   inline: true },
        { name: 'Coins',           value: String(coins),                               inline: true },
        { name: 'Best Score',      value: String(statMap['BestScore']  || 0),         inline: true },
        { name: 'Total Kills',     value: String(statMap['TotalKills'] || 0),         inline: true },
        { name: 'Games Played',    value: String(statMap['GamesPlayed']|| 0),         inline: true },
        { name: 'Banned',          value: banned ? '🔴 Yes' : 'No',                   inline: true },
        { name: 'Items',           value: items.length ? items.join(', ') : 'None',   inline: false },
      );

    return interaction.editReply({ embeds: [embed] });
  }
};
