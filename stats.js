const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db    = require('../db.js');
const pf    = require('../playfab.js');
const utils = require('../utils.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('stats')
    .setDescription('View detailed game stats for a player')
    .addUserOption(o => o.setName('user').setDescription('Discord user (must be linked)').setRequired(false))
    .addStringOption(o => o.setName('playfab_id').setDescription('Direct PlayFab ID').setRequired(false)),

  async execute(interaction) {
    await interaction.deferReply();

    let playfabId;
    const targetUser   = interaction.options.getUser('user');
    const playfabIdOpt = interaction.options.getString('playfab_id');

    if (playfabIdOpt) {
      playfabId = playfabIdOpt.trim().toUpperCase();
    } else if (targetUser) {
      playfabId = db.getPlayfabId(targetUser.id);
      if (!playfabId) return interaction.editReply({ embeds: [utils.errorEmbed('Not Linked', `<@${targetUser.id}> hasn't linked their account.`)] });
    } else {
      playfabId = db.getPlayfabId(interaction.user.id);
      if (!playfabId) return interaction.editReply({ embeds: [utils.errorEmbed('Not Linked', 'Link your account with `/link <playfab_id>` first!')] });
    }

    let profile, stats, data;
    try {
      [profile, stats, data] = await Promise.all([
        pf.getPlayerProfile(playfabId),
        pf.getPlayerStats(playfabId),
        pf.getPlayerData(playfabId, ['role', 'vc']),
      ]);
    } catch (err) {
      return interaction.editReply({ embeds: [utils.errorEmbed('Failed', err.message)] });
    }

    const displayName = profile?.PlayerProfile?.DisplayName || 'Unknown Player';
    const statMap = {};
    for (const s of (stats?.Statistics || [])) statMap[s.StatisticName] = s.Value;

    const role = data?.Data?.role?.Value || 'player';
    const coins = data?.Data?.vc?.Value || '0';
    const banned = pf.isCurrentlyBanned(profile);

    // Rank based on best score
    const bestScore = statMap['BestScore'] || 0;
    let rank = '🥚 Hatchling';
    if (bestScore >= 100000) rank = '🐉 Legend';
    else if (bestScore >= 50000) rank = '🦅 Apex';
    else if (bestScore >= 25000) rank = '🔥 Elite';
    else if (bestScore >= 10000) rank = '⚡ Serpent';
    else if (bestScore >= 5000)  rank = '🌿 Slitherer';
    else if (bestScore >= 1000)  rank = '🥚 Crawler';

    const roleColors = { owner: utils.COLORS.gold, moderator: utils.COLORS.blue, player: utils.COLORS.green };
    const roleEmoji  = { owner: '👑', moderator: '🛡️', player: '🎮' };

    const embed = new EmbedBuilder()
      .setColor(banned ? utils.COLORS.red : (roleColors[role] || utils.COLORS.green))
      .setTitle(`${roleEmoji[role] || '🎮'}  ${displayName}`)
      .setDescription(banned ? '🔴 **This account is currently banned.**' : null)
      .addFields(
        { name: '🏅 Rank',       value: rank,                                  inline: true },
        { name: '🎭 Role',       value: role.charAt(0).toUpperCase()+role.slice(1), inline: true },
        { name: '🪙 Coins',      value: parseInt(coins).toLocaleString(),       inline: true },
        { name: '🏆 Best Score', value: (statMap['BestScore']    || 0).toLocaleString(), inline: true },
        { name: '💀 Total Kills',value: (statMap['TotalKills']   || 0).toLocaleString(), inline: true },
        { name: '🎮 Games',      value: (statMap['GamesPlayed']  || 0).toLocaleString(), inline: true },
      )
      .setFooter({ text: `PlayFab ID: ${playfabId}` })
      .setTimestamp();

    return interaction.editReply({ embeds: [embed] });
  }
};
