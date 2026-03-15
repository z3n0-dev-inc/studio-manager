const { SlashCommandBuilder } = require('discord.js');
const db    = require('../db.js');
const pf    = require('../playfab.js');
const utils = require('../utils.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('profile')
    .setDescription('View a PlayFab player profile')
    .addUserOption(o => o.setName('user').setDescription('Discord user to look up (must be linked)').setRequired(false))
    .addStringOption(o => o.setName('playfab_id').setDescription('Direct PlayFab ID lookup').setRequired(false)),

  async execute(interaction) {
    await interaction.deferReply();

    const targetUser   = interaction.options.getUser('user');
    const playfabIdOpt = interaction.options.getString('playfab_id');

    let playfabId, linkedDiscordId;

    if (playfabIdOpt) {
      playfabId      = playfabIdOpt.trim().toUpperCase();
      linkedDiscordId = db.getDiscordId(playfabId);
    } else if (targetUser) {
      playfabId = db.getPlayfabId(targetUser.id);
      if (!playfabId) {
        return interaction.editReply({
          embeds: [utils.errorEmbed('Not Linked', `<@${targetUser.id}> hasn't linked their PlayFab account. They need to run \`/link\`.`)]
        });
      }
      linkedDiscordId = targetUser.id;
    } else {
      // Default: self
      playfabId = db.getPlayfabId(interaction.user.id);
      if (!playfabId) {
        return interaction.editReply({
          embeds: [utils.errorEmbed('Not Linked', 'You haven\'t linked your account yet. Run `/link <playfab_id>` first!')]
        });
      }
      linkedDiscordId = interaction.user.id;
    }

    let profile, stats;
    try {
      [profile, stats] = await Promise.all([
        pf.getPlayerProfile(playfabId),
        pf.getPlayerStats(playfabId),
      ]);
    } catch (err) {
      return interaction.editReply({
        embeds: [utils.errorEmbed('Lookup Failed', `Could not find player \`${playfabId}\`.\n${err.message}`)]
      });
    }

    const embed = utils.profileEmbed(profile, stats, linkedDiscordId);
    embed.setFooter({ text: `Requested by ${interaction.user.tag}` });

    return interaction.editReply({ embeds: [embed] });
  }
};
