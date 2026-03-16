const { SlashCommandBuilder } = require('discord.js');
const db = require('../db.js');
const { ok, err } = require('../utils.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unlink')
    .setDescription('Unlink your Discord from PlayFab'),

  async execute(interaction) {
    const pfId = db.getPlayfabId(interaction.user.id);
    if (!pfId) {
      return interaction.reply({ embeds: [err('Not Linked', 'Your Discord is not linked to any PlayFab account.')], ephemeral: true });
    }
    db.unlinkAccount(interaction.user.id);
    return interaction.reply({ embeds: [ok('Unlinked', 'Your Discord has been unlinked from PlayFab.')], ephemeral: true });
  }
};
