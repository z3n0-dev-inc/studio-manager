const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { COLORS, FOOTER, requireStaff, isOwner } = require('../utils.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('adminpanel')
    .setDescription('Open the admin panel for moderation tools'),

  async execute(interaction) {
    if (!await requireStaff(interaction)) return;
    const owner = isOwner(interaction);

    const staffCmds = [
      '`/playfabban` — Ban a player',
      '`/pfunban` — Unban a player',
      '`/force_player_info` — View any player\'s info',
      '`/actionlogs` — View recent mod actions',
    ];

    const ownerCmds = [
      '`/grantitem` — Grant a catalog item',
      '`/removecosmetic` — Remove a cosmetic',
      '`/force_update_cosmetics` — Force cosmetic update',
    ];

    const embed = new EmbedBuilder()
      .setColor(COLORS.purple)
      .setTitle('Admin Panel')
      .addFields({ name: 'Staff Commands', value: staffCmds.join('\n'), inline: false });

    if (owner) {
      embed.addFields({ name: 'Owner Commands', value: ownerCmds.join('\n'), inline: false });
    }

    embed.setFooter({ text: FOOTER }).setTimestamp();
    return interaction.reply({ embeds: [embed], ephemeral: true });
  }
};
