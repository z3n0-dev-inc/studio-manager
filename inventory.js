const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db    = require('../db.js');
const pf    = require('../playfab.js');
const utils = require('../utils.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('inventory')
    .setDescription('View a player\'s game inventory and currency')
    .addUserOption(o => o.setName('user').setDescription('Discord user (must be linked)').setRequired(false))
    .addStringOption(o => o.setName('playfab_id').setDescription('PlayFab ID').setRequired(false)),

  async execute(interaction) {
    await interaction.deferReply();

    let playfabId;
    const targetUser   = interaction.options.getUser('user');
    const playfabIdOpt = interaction.options.getString('playfab_id');

    if (playfabIdOpt) {
      playfabId = playfabIdOpt.trim().toUpperCase();
    } else if (targetUser) {
      if (targetUser.id !== interaction.user.id && !utils.isStaff(interaction)) {
        return interaction.editReply({ embeds: [utils.errorEmbed('No Permission', 'Only staff can view other players\' inventory.')] });
      }
      playfabId = db.getPlayfabId(targetUser.id);
      if (!playfabId) return interaction.editReply({ embeds: [utils.errorEmbed('Not Linked', 'That user hasn\'t linked their account.')] });
    } else {
      playfabId = db.getPlayfabId(interaction.user.id);
      if (!playfabId) return interaction.editReply({ embeds: [utils.errorEmbed('Not Linked', 'Link your account with `/link` first!')] });
    }

    let profile, inv;
    try {
      [profile, inv] = await Promise.all([
        pf.getPlayerProfile(playfabId),
        pf.getPlayerInventory(playfabId),
      ]);
    } catch (err) {
      return interaction.editReply({ embeds: [utils.errorEmbed('Failed', err.message)] });
    }

    const displayName = profile?.PlayerProfile?.DisplayName || playfabId;
    const items       = inv?.Inventory || [];
    const currencies  = inv?.VirtualCurrency || {};

    // Group items by ItemId
    const grouped = {};
    for (const item of items) {
      const key = item.ItemId;
      grouped[key] = (grouped[key] || 0) + 1;
    }

    const currencyLines = Object.entries(currencies)
      .map(([k, v]) => `**${k}:** ${v.toLocaleString()}`)
      .join('  •  ') || 'None';

    const itemLines = Object.entries(grouped)
      .slice(0, 20)
      .map(([id, qty]) => qty > 1 ? `\`${id}\` ×${qty}` : `\`${id}\``)
      .join('\n') || 'No items';

    const embed = new EmbedBuilder()
      .setColor(utils.COLORS.gold)
      .setTitle(`🎒  ${displayName}'s Inventory`)
      .addFields(
        { name: '💰 Virtual Currency', value: currencyLines, inline: false },
        { name: `📦 Items (${items.length})`, value: items.length > 20 ? itemLines + `\n...and ${items.length-20} more` : itemLines, inline: false },
      )
      .setFooter({ text: `PlayFab ID: ${playfabId}` })
      .setTimestamp();

    return interaction.editReply({ embeds: [embed] });
  }
};
