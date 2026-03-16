const { SlashCommandBuilder } = require('discord.js');
const db = require('../db.js');
const pf = require('../playfab.js');
const { ok, err, requireOwner, logAction } = require('../utils.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('grantitem')
    .setDescription('Grant an item to a linked user (owner only)')
    .addStringOption(o => o.setName('target').setDescription('@Discord, in-game name, or PlayFab ID').setRequired(true))
    .addStringOption(o => o.setName('item_id').setDescription('Catalog item ID').setRequired(true))
    .addStringOption(o => o.setName('catalog').setDescription('Catalog version (default: VenomSnake_v1)').setRequired(false)),

  async execute(interaction, client) {
    if (!await requireOwner(interaction)) return;
    await interaction.deferReply({ ephemeral: true });

    const targetStr = interaction.options.getString('target');
    const itemId    = interaction.options.getString('item_id');
    const catalog   = interaction.options.getString('catalog') || 'VenomSnake_v1';

    let pfId, displayName;
    const mention = targetStr.match(/^<@!?(\d+)>$/);
    if (mention) {
      pfId = db.getPlayfabId(mention[1]);
      if (!pfId) return interaction.editReply({ embeds: [err('Not Linked', 'That user has no linked account.')] });
    } else {
      const resolved = await pf.resolvePlayer(targetStr);
      if (!resolved) return interaction.editReply({ embeds: [err('Not Found', `No account found for **${targetStr}**.`)] });
      pfId = resolved.playfabId; displayName = resolved.displayName;
    }

    if (!displayName) {
      try { displayName = (await pf.getPlayerProfile(pfId))?.PlayerProfile?.DisplayName || pfId; } catch { displayName = pfId; }
    }

    try {
      await pf.grantItem(pfId, itemId, catalog);
    } catch (e) {
      return interaction.editReply({ embeds: [err('Grant Failed', `\`${e.message}\``)] });
    }

    await logAction(client, 'GRANT', `Item: \`${itemId}\` — Catalog: ${catalog}`, `<@${interaction.user.id}>`, `${displayName} (\`${pfId}\`)`);
    return interaction.editReply({ embeds: [ok('Item Granted', `\`${itemId}\` → **${displayName}**`)] });
  }
};
