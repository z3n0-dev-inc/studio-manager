const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../db.js');
const pf = require('../playfab.js');
const { COLORS, FOOTER } = require('../utils.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('status')
    .setDescription('Check your link status'),

  async execute(interaction) {
    const pfId = db.getPlayfabId(interaction.user.id);
    if (!pfId) {
      return interaction.reply({
        embeds: [new EmbedBuilder()
          .setColor(COLORS.red)
          .setTitle('Not Linked')
          .setDescription('Your Discord is not linked to a PlayFab account.\nRun `/link <username>` to connect.')
          .setFooter({ text: FOOTER })
          .setTimestamp()],
        ephemeral: true
      });
    }
    let displayName = pfId;
    try {
      const profile = await pf.getPlayerProfile(pfId);
      displayName = profile?.PlayerProfile?.DisplayName || pfId;
    } catch {}
    return interaction.reply({
      embeds: [new EmbedBuilder()
        .setColor(COLORS.green)
        .setTitle('Linked')
        .addFields(
          { name: 'Discord',    value: `<@${interaction.user.id}>`, inline: true },
          { name: 'In-game',    value: displayName,                  inline: true },
          { name: 'PlayFab ID', value: `\`${pfId}\``,               inline: false },
        )
        .setFooter({ text: FOOTER })
        .setTimestamp()],
      ephemeral: true
    });
  }
};
