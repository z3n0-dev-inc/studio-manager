const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const utils = require('../utils.js');
const { HELP, GRANT, COLORS, FOOTER } = require('../messages.js');

// ── /help ─────────────────────────────────────────────────────────────
const help = {
  data: new SlashCommandBuilder()
    .setName('help')
    .setDescription('Show all Z3N0 Bot commands'),

  async execute(interaction) {
    const isStaff = utils.isStaff(interaction);
    const isOwner = utils.isOwner(interaction);

    const embed = new EmbedBuilder()
      .setColor(COLORS.success)
      .setTitle(HELP.embed_title)
      .setDescription(HELP.embed_description)
      .addFields({
        name: HELP.player_section_title,
        value: HELP.player_commands.join('\n'),
        inline: false,
      });

    if (isStaff) {
      embed.addFields({ name: HELP.staff_section_title, value: HELP.staff_commands.join('\n'), inline: false });
    }
    if (isOwner) {
      embed.addFields({ name: HELP.owner_section_title, value: HELP.owner_commands.join('\n'), inline: false });
    }

    embed.addFields(
      { name: '\u200b',       value: HELP.duration_help, inline: false },
      { name: 'Target format', value: HELP.target_help,  inline: false },
    );

    embed.setFooter({ text: FOOTER }).setTimestamp();
    return interaction.reply({ embeds: [embed], ephemeral: true });
  }
};

// ── /grantitem ────────────────────────────────────────────────────────
const grantItem = {
  data: new SlashCommandBuilder()
    .setName('grantitem')
    .setDescription('[OWNER] Grant a catalog item to a player')
    .addStringOption(o => o.setName('target').setDescription('PlayFab ID, username, or @Discord').setRequired(true))
    .addStringOption(o => o.setName('item_id').setDescription('Catalog item ID').setRequired(true))
    .addStringOption(o => o.setName('catalog').setDescription('Catalog version (default: main)').setRequired(false)),

  async execute(interaction) {
    if (!await utils.requireOwner(interaction)) return;
    await interaction.deferReply({ ephemeral: true });

    const targetStr = interaction.options.getString('target');
    const itemId    = interaction.options.getString('item_id');
    const catalog   = interaction.options.getString('catalog') || 'main';
    const db        = require('../db.js');
    const pf        = require('../playfab.js');

    let playfabId;
    const mention = targetStr.match(/^<@!?(\d+)>$/);
    if (mention) {
      playfabId = db.getPlayfabId(mention[1]);
      if (!playfabId) return interaction.editReply({ embeds: [utils.errorEmbed(GRANT.not_linked_title, GRANT.not_linked_body)] });
    } else if (/^[A-F0-9]{14,16}$/i.test(targetStr)) {
      playfabId = targetStr.toUpperCase();
    } else {
      try {
        const r = await pf.pfRequest('/Server/GetAccountInfo', { TitleDisplayName: targetStr });
        playfabId = r?.AccountInfo?.PlayFabId;
      } catch {}
      if (!playfabId) return interaction.editReply({ embeds: [utils.errorEmbed(GRANT.not_found_title, GRANT.not_found_body(targetStr))] });
    }

    let profile;
    try { profile = await pf.getPlayerProfile(playfabId); } catch {
      return interaction.editReply({ embeds: [utils.errorEmbed(GRANT.not_found_title, GRANT.not_found_body(playfabId))] });
    }

    try {
      await pf.grantItem(playfabId, itemId, catalog);
    } catch (err) {
      return interaction.editReply({ embeds: [utils.errorEmbed(GRANT.failed_title, `\`${err.message}\``)] });
    }

    const displayName = profile?.PlayerProfile?.DisplayName || playfabId;
    await utils.logAction(interaction.client, 'GRANT', GRANT.log_detail(displayName, itemId), interaction.user.tag, displayName);

    return interaction.editReply({
      embeds: [utils.successEmbed(GRANT.success_title, GRANT.success_body(itemId, displayName))]
    });
  }
};

module.exports = [help, grantItem];
