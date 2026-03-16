const { SlashCommandBuilder } = require('discord.js');
const db    = require('../db.js');
const pf    = require('../playfab.js');
const utils = require('../utils.js');
const { UNBAN } = require('../messages.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('pfunban')
    .setDescription('[STAFF] Remove a ban from a player')
    .addStringOption(o => o.setName('target')
      .setDescription('@DiscordUser, PlayFab ID, or in-game display name')
      .setRequired(true))
    .addStringOption(o => o.setName('reason')
      .setDescription('Reason for the unban')
      .setRequired(false)),

  async execute(interaction, client) {
    if (!await utils.requireStaff(interaction)) return;
    await interaction.deferReply({ ephemeral: true });

    const targetStr = interaction.options.getString('target');
    const reason    = interaction.options.getString('reason') || 'No reason given';

    let playfabId, displayName;

    const mentionMatch = targetStr.match(/^<@!?(\d+)>$/);
    if (mentionMatch) {
      playfabId = db.getPlayfabId(mentionMatch[1]);
      if (!playfabId) {
        return interaction.editReply({ embeds: [utils.errorEmbed(UNBAN.not_linked_title, UNBAN.not_linked_body)] });
      }
    } else {
      const resolved = await pf.resolvePlayer(targetStr);
      if (!resolved) {
        return interaction.editReply({ embeds: [utils.errorEmbed(UNBAN.not_found_title, UNBAN.not_found_body(targetStr))] });
      }
      playfabId   = resolved.playfabId;
      displayName = resolved.displayName;
    }

    if (!displayName) {
      try {
        const profile = await pf.getPlayerProfile(playfabId);
        displayName = profile?.PlayerProfile?.DisplayName || playfabId;
      } catch {
        displayName = playfabId;
      }
    }

    let result;
    try {
      result = await pf.unbanPlayer(playfabId);
    } catch (err) {
      return interaction.editReply({ embeds: [utils.errorEmbed(UNBAN.failed_title, UNBAN.failed_body(err.message))] });
    }

    if (!result.success) {
      return interaction.editReply({
        embeds: [utils.errorEmbed(UNBAN.not_banned_title, UNBAN.not_banned_body(displayName))]
      });
    }

    await utils.logAction(
      client, 'UNBAN',
      UNBAN.log_detail(displayName, playfabId, reason),
      `<@${interaction.user.id}> (${interaction.user.tag})`,
      `${displayName} (\`${playfabId}\`)`
    );

    return interaction.editReply({
      embeds: [utils.successEmbed(
        UNBAN.success_title,
        UNBAN.success_body(displayName, playfabId),
        UNBAN.success_fields(reason)
      )]
    });
  }
};
