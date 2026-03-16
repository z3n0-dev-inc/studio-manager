const { SlashCommandBuilder } = require('discord.js');
const db    = require('../db.js');
const pf    = require('../playfab.js');
const utils = require('../utils.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('profile')
    .setDescription('View a PlayFab player profile')
    .addUserOption(o => o.setName('user').setDescription('Discord user (must be linked)').setRequired(false))
    .addStringOption(o => o.setName('playfab_id').setDescription('Direct PlayFab ID or display name').setRequired(false)),

  async execute(interaction) {
    await interaction.deferReply();

    const targetUser   = interaction.options.getUser('user');
    const playfabIdOpt = interaction.options.getString('playfab_id');

    let playfabId, linkedDiscordId;

    if (playfabIdOpt) {
      // Could be ID or display name — resolve it
      const resolved = await pf.resolvePlayer(playfabIdOpt.trim());
      if (!resolved) {
        return interaction.editReply({
          embeds: [utils.errorEmbed('Not Found', `Couldn't find a player matching \`${playfabIdOpt}\`.`)]
        });
      }
      playfabId       = resolved.playfabId;
      linkedDiscordId = db.getDiscordId(playfabId);
    } else if (targetUser) {
      playfabId = db.getPlayfabId(targetUser.id);
      if (!playfabId) {
        return interaction.editReply({
          embeds: [utils.errorEmbed('Not Linked', `<@${targetUser.id}> hasn't linked their PlayFab account.`)]
        });
      }
      linkedDiscordId = targetUser.id;
    } else {
      playfabId = db.getPlayfabId(interaction.user.id);
      if (!playfabId) {
        return interaction.editReply({
          embeds: [utils.errorEmbed('Not Linked', 'You haven\'t linked your account yet. Run `/link <your in-game name>` first!')]
        });
      }
      linkedDiscordId = interaction.user.id;
    }

    let profile, stats, inventory;
    try {
      [profile, stats, inventory] = await Promise.all([
        pf.getPlayerProfile(playfabId),
        pf.getPlayerStats(playfabId).catch(() => null),
        pf.getPlayerInventory(playfabId).catch(() => null),
      ]);
    } catch (err) {
      return interaction.editReply({
        embeds: [utils.errorEmbed('Lookup Failed', `Could not find player \`${playfabId}\`.\n${err.message}`)]
      });
    }

    const embed = utils.profileEmbed(profile, stats, inventory, linkedDiscordId);
    embed.setFooter({ text: `Requested by ${interaction.user.tag}` });

    return interaction.editReply({ embeds: [embed] });
  }
};
