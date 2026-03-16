const { SlashCommandBuilder } = require('discord.js');
const db = require('../db.js');
const pf = require('../playfab.js');
const { ok, err, requireStaff, logAction } = require('../utils.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('pfunban')
    .setDescription('Remove a ban from a player (staff only)')
    .addStringOption(o => o.setName('target').setDescription('@Discord, in-game name, or PlayFab ID').setRequired(true))
    .addStringOption(o => o.setName('reason').setDescription('Reason').setRequired(false)),

  async execute(interaction, client) {
    if (!await requireStaff(interaction)) return;
    await interaction.deferReply({ ephemeral: true });

    const targetStr = interaction.options.getString('target');
    const reason    = interaction.options.getString('reason') || 'No reason given';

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

    const result = await pf.unbanPlayer(pfId).catch(e => ({ success: false, message: e.message }));
    if (!result.success) {
      return interaction.editReply({ embeds: [err('Not Banned', result.message || `**${displayName}** has no active bans.`)] });
    }

    await logAction(client, 'UNBAN', `Reason: ${reason}`, `<@${interaction.user.id}>`, `${displayName} (\`${pfId}\`)`);
    return interaction.editReply({ embeds: [ok('Unbanned', `**${displayName}** (\`${pfId}\`) has been unbanned.`)] });
  }
};
