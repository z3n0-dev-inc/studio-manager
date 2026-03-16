const { SlashCommandBuilder } = require('discord.js');
const db    = require('../db.js');
const pf    = require('../playfab.js');
const utils = require('../utils.js');
const { BAN } = require('../messages.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('pfban')
    .setDescription('[STAFF] Ban a player from the game via PlayFab')
    .addStringOption(o => o.setName('target')
      .setDescription('@DiscordUser, PlayFab ID, or in-game display name')
      .setRequired(true))
    .addStringOption(o => o.setName('reason')
      .setDescription('Reason for the ban')
      .setRequired(true))
    .addStringOption(o => o.setName('duration')
      .setDescription('Duration: perm, 1h, 12h, 24h, 7d, 30d (default: perm)')
      .setRequired(false)),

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

    let playfabId, displayName;

    // Check if it's a Discord mention
    const mentionMatch = targetStr.match(/^<@!?(\d+)>$/);
    if (mentionMatch) {
      playfabId = db.getPlayfabId(mentionMatch[1]);
      if (!playfabId) {
        return interaction.editReply({ embeds: [utils.errorEmbed(BAN.not_linked_title, BAN.not_linked_body)] });
      }
      try {
        const profile = await pf.getPlayerProfile(playfabId);
        displayName = profile?.PlayerProfile?.DisplayName || playfabId;
      } catch {
        return interaction.editReply({ embeds: [utils.errorEmbed(BAN.not_found_title, BAN.not_found_body(playfabId))] });
      }
    } else {
      // Try resolving by ID, username, or display name
      const resolved = await pf.resolvePlayer(targetStr);
      if (!resolved) {
        return interaction.editReply({ embeds: [utils.errorEmbed(BAN.not_found_title, BAN.not_found_body(targetStr))] });
      }
      playfabId   = resolved.playfabId;
      displayName = resolved.displayName;
    }

    // Prevent banning owners (unless executor is also owner)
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
      embeds: [utils.banEmbed(displayName, playfabId, durationText, reason, interaction.user)]
    });
  }
};
