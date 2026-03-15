const { SlashCommandBuilder } = require('discord.js');
const db    = require('../db.js');
const pf    = require('../playfab.js');
const utils = require('../utils.js');
const { LINK } = require('../messages.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('link')
    .setDescription('Link your Discord to your VENOM/PlayFab account')
    .addStringOption(o => o
      .setName('id_or_username')
      .setDescription('Your PlayFab ID (16-char hex) OR your in-game display name')
      .setRequired(true)
    ),

  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });

    const query     = interaction.options.getString('id_or_username').trim();
    const discordId = interaction.user.id;

    let playfabId = null;
    let displayName = null;

    // Try as PlayFab ID first
    if (/^[A-F0-9]{14,16}$/i.test(query)) {
      try {
        const result = await pf.getPlayerProfile(query.toUpperCase());
        playfabId   = query.toUpperCase();
        displayName = result?.PlayerProfile?.DisplayName || playfabId;
      } catch {}
    }

    // Try by username
    if (!playfabId) {
      try {
        const result = await pf.pfRequest('/Server/GetAccountInfo', { Username: query });
        if (result?.AccountInfo?.PlayFabId) {
          playfabId   = result.AccountInfo.PlayFabId;
          displayName = result.AccountInfo.TitleInfo?.DisplayName || result.AccountInfo.Username || playfabId;
        }
      } catch {}
    }

    // Try by display name
    if (!playfabId) {
      try {
        const result = await pf.pfRequest('/Server/GetAccountInfo', { TitleDisplayName: query });
        if (result?.AccountInfo?.PlayFabId) {
          playfabId   = result.AccountInfo.PlayFabId;
          displayName = result.AccountInfo.TitleInfo?.DisplayName || result.AccountInfo.Username || playfabId;
        }
      } catch {}
    }

    if (!playfabId) {
      return interaction.editReply({
        embeds: [utils.errorEmbed(LINK.not_found_title, LINK.not_found_body(query))]
      });
    }

    const existingDiscord = db.getDiscordId(playfabId);
    if (existingDiscord && existingDiscord !== discordId) {
      return interaction.editReply({
        embeds: [utils.errorEmbed(LINK.already_linked_title, LINK.already_linked_body)]
      });
    }

    db.linkAccount(discordId, playfabId);

    return interaction.editReply({
      embeds: [utils.successEmbed(
        LINK.success_title,
        LINK.success_body(displayName),
        LINK.success_fields(displayName, playfabId)
      )]
    });
  }
};
