const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../db.js');
const pf = require('../playfab.js');
const { COLORS, FOOTER, err, requireOwner, logAction } = require('../utils.js');
const config = require('../../config/config.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('force_update_cosmetics')
    .setDescription('Force update cosmetics for a user (admin only)')
    .addUserOption(o => o.setName('user').setDescription('Discord user').setRequired(true))
    .addStringOption(o => o.setName('item_id').setDescription('Specific item to grant (optional — grants all role cosmetics if blank)').setRequired(false)),

  async execute(interaction, client) {
    if (!await requireOwner(interaction)) return;
    await interaction.deferReply({ ephemeral: true });

    const targetUser = interaction.options.getUser('user');
    const specificItem = interaction.options.getString('item_id');

    const pfId = db.getPlayfabId(targetUser.id);
    if (!pfId) {
      return interaction.editReply({ embeds: [err('Not Linked', `<@${targetUser.id}> has no linked account.`)] });
    }

    let displayName = pfId;
    try { displayName = (await pf.getPlayerProfile(pfId))?.PlayerProfile?.DisplayName || pfId; } catch {}

    const catalog = config.CATALOG_VERSION || 'VenomSnake_v1';

    if (specificItem) {
      try {
        await pf.grantItem(pfId, specificItem, catalog);
        await logAction(client, 'GRANT', `Force granted \`${specificItem}\``, `<@${interaction.user.id}>`, `${displayName} (\`${pfId}\`)`);
        return interaction.editReply({ embeds: [new EmbedBuilder().setColor(COLORS.green).setTitle('Done').setDescription(`Granted \`${specificItem}\` to **${displayName}**.`).setFooter({ text: FOOTER }).setTimestamp()] });
      } catch (e) {
        return interaction.editReply({ embeds: [err('Failed', e.message)] });
      }
    }

    // Grant all role-mapped cosmetics for this user
    const roleMap = config.COSMETIC_ROLE_MAP || {};
    const guild = interaction.guild;
    let member;
    try { member = await guild.members.fetch(targetUser.id); } catch {}

    const toGrant = [];
    for (const [roleId, itemId] of Object.entries(roleMap)) {
      if (member?.roles?.cache?.has(roleId)) toGrant.push(itemId);
    }

    if (!toGrant.length) {
      return interaction.editReply({ embeds: [err('No Cosmetics', `**${displayName}** has no qualifying roles, or no role map is configured.`)] });
    }

    const granted = [], failed = [];
    for (const itemId of toGrant) {
      try { await pf.grantItem(pfId, itemId, catalog); granted.push(itemId); } catch { failed.push(itemId); }
    }

    await logAction(client, 'GRANT', `Force cosmetics: ${granted.join(', ')}`, `<@${interaction.user.id}>`, `${displayName} (\`${pfId}\`)`);
    return interaction.editReply({ embeds: [new EmbedBuilder()
      .setColor(COLORS.green).setTitle('Cosmetics Updated')
      .setDescription(`Updated cosmetics for **${displayName}**.`)
      .addFields(
        ...(granted.length ? [{ name: 'Granted', value: granted.map(i=>`\`${i}\``).join(', '), inline: false }] : []),
        ...(failed.length  ? [{ name: 'Failed',  value: failed.map(i=>`\`${i}\``).join(', '),  inline: false }] : []),
      )
      .setFooter({ text: FOOTER }).setTimestamp()] });
  }
};
