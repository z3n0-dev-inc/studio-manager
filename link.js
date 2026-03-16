const { SlashCommandBuilder } = require('discord.js');
const db = require('../db.js');
const pf = require('../playfab.js');
const { ok, err } = require('../utils.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('link')
    .setDescription('Link Discord to PlayFab')
    .addStringOption(o => o.setName('username')
      .setDescription('Your in-game name, username, or PlayFab ID')
      .setRequired(true)),

  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });
    const query = interaction.options.getString('username').trim();

    let resolved;
    try {
      resolved = await pf.resolvePlayer(query);
    } catch {
      return interaction.editReply({ embeds: [err('Error', 'Could not reach PlayFab. Try again in a moment.')] });
    }

    if (!resolved) {
      return interaction.editReply({ embeds: [err('Not Found', `No account found for **${query}**.\n\nTry your exact in-game display name or PlayFab ID.`)] });
    }

    const existing = db.getDiscordId(resolved.playfabId);
    if (existing && existing !== interaction.user.id) {
      return interaction.editReply({ embeds: [err('Already Linked', 'That PlayFab account is linked to a different Discord. Contact staff.')] });
    }

    db.linkAccount(interaction.user.id, resolved.playfabId);

    return interaction.editReply({ embeds: [ok('Account Linked', `You are now linked to **${resolved.displayName}**.`, [
      { name: 'In-game Name', value: resolved.displayName,        inline: true },
      { name: 'PlayFab ID',   value: `\`${resolved.playfabId}\``, inline: true },
    ])] });
  }
};
