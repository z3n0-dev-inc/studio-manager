const { SlashCommandBuilder } = require('discord.js');
const db = require('../db.js');
const pf = require('../playfab.js');
const { ok, err, requireStaff, logAction, parseDuration, fmtDuration } = require('../utils.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('playfabban')
    .setDescription('Ban a user by username or Discord ID (staff only)')
    .addStringOption(o => o.setName('target').setDescription('@Discord, in-game name, or PlayFab ID').setRequired(true))
    .addStringOption(o => o.setName('reason').setDescription('Reason').setRequired(true))
    .addStringOption(o => o.setName('duration').setDescription('perm, 1h, 12h, 24h, 7d, 30d — default: perm').setRequired(false)),

  async execute(interaction, client) {
    if (!await requireStaff(interaction)) return;
    await interaction.deferReply({ ephemeral: true });

    const targetStr   = interaction.options.getString('target');
    const reason      = interaction.options.getString('reason');
    const durationStr = interaction.options.getString('duration') || 'perm';

    const hours = parseDuration(durationStr);
    if (hours === null) {
      return interaction.editReply({ embeds: [err('Invalid Duration', 'Use: `perm`, `1h`, `12h`, `24h`, `7d`, `30d`')] });
    }

    let pfId, displayName;
    const mention = targetStr.match(/^<@!?(\d+)>$/);
    if (mention) {
      pfId = db.getPlayfabId(mention[1]);
      if (!pfId) return interaction.editReply({ embeds: [err('Not Linked', 'That user has no linked PlayFab account.')] });
    } else {
      const resolved = await pf.resolvePlayer(targetStr);
      if (!resolved) return interaction.editReply({ embeds: [err('Not Found', `No account found for **${targetStr}**.`)] });
      pfId = resolved.playfabId;
      displayName = resolved.displayName;
    }

    if (!displayName) {
      try { displayName = (await pf.getPlayerProfile(pfId))?.PlayerProfile?.DisplayName || pfId; } catch { displayName = pfId; }
    }

    try {
      await pf.banPlayer(pfId, `${reason} [by ${interaction.user.tag}]`, hours);
    } catch (e) {
      return interaction.editReply({ embeds: [err('Ban Failed', `\`${e.message}\``)] });
    }

    const duration = fmtDuration(hours);
    await logAction(client, 'BAN', `Reason: ${reason} — Duration: ${duration}`, `<@${interaction.user.id}>`, `${displayName} (\`${pfId}\`)`);

    return interaction.editReply({ embeds: [ok('Banned', `Banned **${displayName}** (\`${pfId}\`) — ${duration}\n**Reason:** ${reason}`)] });
  }
};
