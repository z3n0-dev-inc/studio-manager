const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { COLORS, FOOTER } = require('../utils.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('checkinvites')
    .setDescription('Check how many invites a user has')
    .addUserOption(o => o.setName('user').setDescription('User to check (defaults to you)').setRequired(false)),

  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });

    const target = interaction.options.getUser('user') || interaction.user;

    let invites;
    try {
      invites = await interaction.guild.invites.fetch();
    } catch {
      return interaction.editReply({ embeds: [new EmbedBuilder().setColor(COLORS.red).setTitle('Error').setDescription('Could not fetch invites. Make sure the bot has the **Manage Guild** permission.').setFooter({ text: FOOTER }).setTimestamp()] });
    }

    const userInvites = invites.filter(i => i.inviter?.id === target.id);
    const total = userInvites.reduce((acc, i) => acc + (i.uses || 0), 0);

    const lines = userInvites.map(i => `\`${i.code}\` — **${i.uses || 0}** uses — expires: ${i.expiresAt ? `<t:${Math.floor(i.expiresAt.getTime()/1000)}:R>` : 'Never'}`);

    return interaction.editReply({ embeds: [new EmbedBuilder()
      .setColor(COLORS.blue)
      .setTitle(`Invites — ${target.username}`)
      .addFields(
        { name: 'Total Uses', value: String(total),                                       inline: true },
        { name: 'Links',      value: String(userInvites.size),                            inline: true },
        { name: 'Invite List', value: lines.length ? lines.join('\n') : 'No active invites', inline: false },
      )
      .setFooter({ text: FOOTER })
      .setTimestamp()] });
  }
};
