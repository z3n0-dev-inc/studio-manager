const { SlashCommandBuilder } = require('discord.js');
const db = require('../db.js');
const pf = require('../playfab.js');
const { ok, err, requireOwner, logAction } = require('../utils.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('removecosmetic')
    .setDescription('Remove all instances of a cosmetic from a user (admin only)')
    .addStringOption(o => o.setName('target').setDescription('@Discord, in-game name, or PlayFab ID').setRequired(true))
    .addStringOption(o => o.setName('item_id').setDescription('Item ID to remove').setRequired(true)),

  async execute(interaction, client) {
    if (!await requireOwner(interaction)) return;
    await interaction.deferReply({ ephemeral: true });

    const targetStr = interaction.options.getString('target');
    const itemId    = interaction.options.getString('item_id');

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

    // Get inventory and find all instances of this item
    let inventory;
    try { inventory = await pf.getPlayerInventory(pfId); } catch (e) {
      return interaction.editReply({ embeds: [err('Error', e.message)] });
    }

    const instances = (inventory?.Inventory || []).filter(i => i.ItemId === itemId);
    if (!instances.length) {
      return interaction.editReply({ embeds: [err('Not Found', `**${displayName}** doesn't have \`${itemId}\` in their inventory.`)] });
    }

    // Revoke each instance
    const failed = [];
    for (const inst of instances) {
      try { await pf.revokeItem(pfId, inst.ItemInstanceId); } catch { failed.push(inst.ItemInstanceId); }
    }

    const removed = instances.length - failed.length;
    await logAction(client, 'REMOVE_COSMETIC', `Item: \`${itemId}\` — Removed: ${removed}`, `<@${interaction.user.id}>`, `${displayName} (\`${pfId}\`)`);

    if (failed.length) {
      return interaction.editReply({ embeds: [ok('Partially Removed', `Removed ${removed}/${instances.length} instances of \`${itemId}\` from **${displayName}**.\n${failed.length} failed.`)] });
    }
    return interaction.editReply({ embeds: [ok('Cosmetic Removed', `Removed all ${removed} instance(s) of \`${itemId}\` from **${displayName}**.`)] });
  }
};
