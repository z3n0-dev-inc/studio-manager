const { SlashCommandBuilder } = require('discord.js');
const db    = require('../db.js');
const pf    = require('../playfab.js');
const utils = require('../utils.js');
const { BAN } = require('../messages.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('pfban')
    .setDescription('[STAFF] Ban a player from the game via PlayFab')
    .addStringOption(o => o.setName('target').setDescription('PlayFab ID or linked Discord @mention').setRequired(true))
    .addStringOption(o => o.setName('reason').setDescription('Reason for the ban').setRequired(true))
    .addStringOption(o => o.setName('duration').setDescription('Duration: perm, 1h, 24h, 7d, 30d (default: perm)').setRequired(false)),

  async execute(interaction, client) {
    if (!await utils.requireStaff(interaction)) return;
    await interaction.deferReply({ ephemeral: true });

    const targetStr   = interaction.options.getString('target');
    const reason      = interaction.options.getString('reason');
    const durationStr = interaction.options.getString('duration') || 'perm';

    const hours = utils.parseDuration(durationStr);
    if (hours === null) {
      return interaction.editReply({ embeds: [utils.errorEmbed(BAN.invalid_duration_title, BAN.invalid_duration_body)] });
    }

    let playfabId;
    const mentionMatch = targetStr.match(/^<@!?(\d+)>$/);
    if (mentionMatch) {
      playfabId = db.getPlayfabId(mentionMatch[1]);
      if (!playfabId) return interaction.editReply({ embeds: [utils.errorEmbed(BAN.not_linked_title, BAN.not_linked_body)] });
    } else {
      playfabId = targetStr.trim().toUpperCase();
    }

    let profile;
    try {
      profile = await pf.getPlayerProfile(playfabId);
    } catch {
      return interaction.editReply({ embeds: [utils.errorEmbed(BAN.not_found_title, BAN.not_found_body(playfabId))] });
    }

    const displayName = profile?.PlayerProfile?.DisplayName || playfabId;

    const playerData = await pf.getPlayerData(playfabId, ['role']).catch(() => ({}));
    if (playerData?.Data?.role?.Value === 'owner' && !utils.isOwner(interaction)) {
      return interaction.editReply({ embeds: [utils.errorEmbed(BAN.forbidden_title, BAN.forbidden_body)] });
    }

    try {
      await pf.banPlayer(playfabId, `${reason} [Banned by ${interaction.user.tag}]`, hours);
    } catch (err) {
      return interaction.editReply({ embeds: [utils.errorEmbed(BAN.failed_title, BAN.failed_body(err.message))] });
    }

    const durationText = utils.formatDuration(hours);

    await utils.logAction(
      client, 'BAN',
      BAN.log_detail(displayName, playfabId, reason, durationText),
      `<@${interaction.user.id}> (${interaction.user.tag})`,
      `${displayName} (\`${playfabId}\`)`
    );

    return interaction.editReply({
      embeds: [utils.successEmbed(
        BAN.success_title,
        BAN.success_body(displayName),
        BAN.success_fields(playfabId, durationText, reason)
      )]
    });
  }
};
