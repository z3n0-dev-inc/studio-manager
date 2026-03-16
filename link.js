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
      .setDescription('Your in-game display name, PlayFab username, or 16-char PlayFab ID')
      .setRequired(true)
    ),

  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });

    const query     = interaction.options.getString('id_or_username').trim();
    const discordId = interaction.user.id;

    // resolvePlayer tries ID → username → display name in order
    const resolved = await pf.resolvePlayer(query);

    if (!resolved) {
      return interaction.editReply({
        embeds: [utils.errorEmbed(LINK.not_found_title, LINK.not_found_body(query))]
      });
    }

    const { playfabId, displayName } = resolved;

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
