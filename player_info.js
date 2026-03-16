const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../db.js');
const pf = require('../playfab.js');
const { COLORS, FOOTER, err } = require('../utils.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('player_info')
    .setDescription('Show all player info for your linked account'),

  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });
    const pfId = db.getPlayfabId(interaction.user.id);
    if (!pfId) {
      return interaction.editReply({ embeds: [err('Not Linked', 'Link your account first with `/link <username>`.')] });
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
        { name: 'Account Created', value: created,                               inline: true },
        { name: 'Last Login',      value: lastLogin,                             inline: true },
        { name: 'Coins',           value: String(coins),                         inline: true },
        { name: 'Best Score',      value: String(statMap['BestScore']  || 0),   inline: true },
        { name: 'Total Kills',     value: String(statMap['TotalKills'] || 0),   inline: true },
        { name: 'Games Played',    value: String(statMap['GamesPlayed']|| 0),   inline: true },
        { name: 'Items',           value: items.length ? items.join(', ') : 'None', inline: false },
        { name: 'Banned',          value: banned ? '🔴 Yes' : 'No',             inline: true },
      );

    return interaction.editReply({ embeds: [embed] });
  }
};
