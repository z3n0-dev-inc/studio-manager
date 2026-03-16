const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../db.js');
const pf = require('../playfab.js');
const { COLORS, FOOTER, err } = require('../utils.js');
const config = require('../../config/config.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('update_cosmetics')
    .setDescription('Update and claim Discord cosmetics based on your roles'),

  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });

    const pfId = db.getPlayfabId(interaction.user.id);
    if (!pfId) {
      return interaction.editReply({ embeds: [err('Not Linked', 'Link your account first with `/link <username>`.')] });
    }

    const roleMap = config.COSMETIC_ROLE_MAP || {};
    if (!Object.keys(roleMap).length) {
      return interaction.editReply({ embeds: [err('Not Configured', 'No cosmetic role mappings are set up. Contact an admin.')] });
    }

    const memberRoles = interaction.member?.roles?.cache;
    if (!memberRoles) {
      return interaction.editReply({ embeds: [err('Error', 'Could not fetch your roles.')] });
    }

    const toGrant = [];
    for (const [roleId, itemId] of Object.entries(roleMap)) {
      if (memberRoles.has(roleId)) toGrant.push(itemId);
    }

    if (!toGrant.length) {
      return interaction.editReply({ embeds: [new EmbedBuilder()
        .setColor(COLORS.grey)
        .setTitle('No Cosmetics')
        .setDescription("You don't have any Discord roles that grant cosmetics.")
        .setFooter({ text: FOOTER })
        .setTimestamp()] });
    }

    const catalog = config.CATALOG_VERSION || 'VenomSnake_v1';
    const granted = [];
    const failed  = [];

    for (const itemId of toGrant) {
      try {
        await pf.grantItem(pfId, itemId, catalog);
        granted.push(itemId);
      } catch {
        failed.push(itemId);
      }
    }

    const fields = [];
    if (granted.length) fields.push({ name: 'Granted', value: granted.map(i => `\`${i}\``).join(', '), inline: false });
    if (failed.length)  fields.push({ name: 'Failed',  value: failed.map(i => `\`${i}\``).join(', '),  inline: false });

    return interaction.editReply({ embeds: [new EmbedBuilder()
      .setColor(granted.length ? COLORS.green : COLORS.red)
      .setTitle('Cosmetics Updated')
      .addFields(fields)
      .setFooter({ text: FOOTER })
      .setTimestamp()] });
  }
};
