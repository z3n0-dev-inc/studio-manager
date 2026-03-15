const { SlashCommandBuilder } = require('discord.js');
const db    = require('../db.js');
const pf    = require('../playfab.js');
const utils = require('../utils.js');
const { UNBAN } = require('../messages.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('pfunban')
    .setDescription('[STAFF] Remove a PlayFab ban from a player')
    .addStringOption(o => o.setName('target').setDescription('PlayFab ID or @Discord user').setRequired(true))
    .addStringOption(o => o.setName('reason').setDescription('Reason for unban').setRequired(false)),

  async execute(interaction, client) {
    if (!await utils.requireStaff(interaction)) return;
    await interaction.deferReply({ ephemeral: true });

    const targetStr = interaction.options.getString('target');
    const reason    = interaction.options.getString('reason') || 'No reason provided';

    let playfabId;
    const mentionMatch = targetStr.match(/^<@!?(\d+)>$/);
    if (mentionMatch) {
      playfabId = db.getPlayfabId(mentionMatch[1]);
      if (!playfabId) return interaction.editReply({ embeds: [utils.errorEmbed(UNBAN.not_linked_title, UNBAN.not_linked_body)] });
    } else {
      playfabId = targetStr.trim().toUpperCase();
    }

    let profile;
    try {
      profile = await pf.getPlayerProfile(playfabId);
    } catch {
      return interaction.editReply({ embeds: [utils.errorEmbed(UNBAN.not_found_title, UNBAN.not_found_body(playfabId))] });
    }

    const displayName = profile?.PlayerProfile?.DisplayName || playfabId;

    if (!pf.isCurrentlyBanned(profile)) {
      return interaction.editReply({ embeds: [utils.infoEmbed(UNBAN.not_banned_title, UNBAN.not_banned_body(displayName))] });
    }

    try {
      const banResult  = await pf.pfRequest('/Server/GetBannedUsers', { PlayFabId: playfabId });
      const activeBans = (banResult?.BanData || []).filter(b => b.Active);
      if (activeBans.length) {
        await pf.pfRequest('/Server/RevokeBans', { BanIds: activeBans.map(b => b.BanId) });
      } else {
        await pf.setPlayerInternalData(playfabId, { BanOverrideRevoked: new Date().toISOString() });
      }
    } catch (err) {
      return interaction.editReply({ embeds: [utils.errorEmbed(UNBAN.failed_title, UNBAN.failed_body(err.message))] });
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
