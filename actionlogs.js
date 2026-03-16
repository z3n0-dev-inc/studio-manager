const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { COLORS, FOOTER, requireStaff } = require('../utils.js');
const config = require('../../config/config.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('actionlogs')
    .setDescription('View recent admin/mod actions (admin/owner only)')
    .addIntegerOption(o => o.setName('limit').setDescription('How many to show (max 15, default 10)').setRequired(false)),

  async execute(interaction) {
    if (!await requireStaff(interaction)) return;
    await interaction.deferReply({ ephemeral: true });

    const limit = Math.min(interaction.options.getInteger('limit') || 10, 15);

    if (!config.LOG_CHANNEL_ID) {
      return interaction.editReply({ embeds: [new EmbedBuilder().setColor(COLORS.red).setTitle('Not Configured').setDescription('No log channel is set in config.').setFooter({ text: FOOTER }).setTimestamp()] });
    }

    let messages;
    try {
      const ch = await interaction.client.channels.fetch(config.LOG_CHANNEL_ID);
      messages = await ch.messages.fetch({ limit });
    } catch (e) {
      return interaction.editReply({ embeds: [new EmbedBuilder().setColor(COLORS.red).setTitle('Error').setDescription(`Could not read log channel: ${e.message}`).setFooter({ text: FOOTER }).setTimestamp()] });
    }

    const logs = messages.filter(m => m.embeds.length > 0).first(limit);
    if (!logs.length) {
      return interaction.editReply({ embeds: [new EmbedBuilder().setColor(COLORS.grey).setTitle('Action Logs').setDescription('No recent actions found.').setFooter({ text: FOOTER }).setTimestamp()] });
    }

    const lines = logs.map(m => {
      const e = m.embeds[0];
      const ts = Math.floor(m.createdTimestamp / 1000);
      return `**${e?.title || 'Action'}** — <t:${ts}:R>`;
    });

    return interaction.editReply({ embeds: [new EmbedBuilder()
      .setColor(COLORS.blue)
      .setTitle('Recent Actions')
      .setDescription(lines.join('\n'))
      .setFooter({ text: `${FOOTER} — Last ${limit} actions` })
      .setTimestamp()] });
  }
};
