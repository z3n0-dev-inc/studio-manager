const { SlashCommandBuilder } = require('discord.js');
const db     = require('../db.js');
const pf     = require('../playfab.js');
const utils  = require('../utils.js');
const https  = require('https');
const config = require('../../config/config.js');
const { REPORT, COLORS } = require('../messages.js');

function sendWebhook(body) {
  return new Promise((resolve) => {
    const payload = JSON.stringify(body);
    const url = new URL(config.REPORT_WEBHOOK);
    const req = https.request({
      hostname: url.hostname,
      path: url.pathname + url.search,
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
    }, res => { res.resume(); resolve(res.statusCode); });
    req.on('error', () => resolve(0));
    req.write(payload);
    req.end();
  });
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('report')
    .setDescription('Report a player to staff')
    .addStringOption(o => o.setName('target')
      .setDescription('In-game name, PlayFab ID, or @Discord mention')
      .setRequired(true))
    .addStringOption(o => o.setName('reason')
      .setDescription('What did they do?')
      .setRequired(true)),

  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });

    const targetStr = interaction.options.getString('target').trim();
    const reason    = interaction.options.getString('reason').trim();

    let playfabId = null;

    // Discord mention → look up via linked account
    const mention = targetStr.match(/^<@!?(\d+)>$/);
    if (mention) {
      playfabId = db.getPlayfabId(mention[1]);
      if (!playfabId) {
        return interaction.editReply({
          embeds: [utils.errorEmbed(REPORT.not_linked_title, REPORT.not_linked_body(mention[1]))]
        });
      }
    } else {
      // Use resolvePlayer — handles ID, username, display name
      const resolved = await pf.resolvePlayer(targetStr);
      if (!resolved) {
        return interaction.editReply({
          embeds: [utils.errorEmbed(REPORT.not_found_title, REPORT.not_found_body(targetStr))]
        });
      }
      playfabId = resolved.playfabId;
    }

    let profile, stats, data;
    try {
      [profile, stats, data] = await Promise.all([
        pf.getPlayerProfile(playfabId),
        pf.getPlayerStats(playfabId).catch(() => null),
        pf.getPlayerData(playfabId, ['role', 'vc', 'warn_count']).catch(() => null),
      ]);
    } catch (err) {
      return interaction.editReply({
        embeds: [utils.errorEmbed(REPORT.fetch_failed_title, err.message)]
      });
    }

    const p           = profile?.PlayerProfile;
    const displayName = p?.DisplayName || playfabId;
    const banned      = pf.isCurrentlyBanned(profile);
    const role        = data?.Data?.role?.Value || 'player';
    const coins       = data?.Data?.vc?.Value || '0';
    const warns       = data?.Data?.warn_count?.Value || '0';
    const linkedDiscord = db.getDiscordId(playfabId);

    // Build report embed matching image 1 — clean two-column layout
    const f = REPORT.webhook_fields;
    const webhookBody = {
      embeds: [{
        title: REPORT.webhook_title,
        color: COLORS.report,
        fields: [
          { name: f.reported_player, value: `**${displayName}**\nID: ${playfabId}`, inline: false },
          { name: f.reported_by,     value: linkedDiscord ? `<@${linkedDiscord}>\n${displayName}\nID: ${playfabId}` : `${interaction.user.tag}\n<@${interaction.user.id}>`, inline: false },
          { name: f.reason,          value: reason, inline: false },
          { name: f.role,            value: role.charAt(0).toUpperCase() + role.slice(1), inline: true },
          { name: f.banned,          value: banned ? '**YES**' : 'No', inline: true },
          { name: f.coins,           value: parseInt(coins).toLocaleString(), inline: true },
        ],
        footer: { text: REPORT.webhook_footer },
        timestamp: new Date().toISOString(),
      }]
    };

    const statusCode = await sendWebhook(webhookBody);
    if (statusCode < 200 || statusCode >= 300) {
      return interaction.editReply({
        embeds: [utils.errorEmbed(REPORT.webhook_failed_title, REPORT.webhook_failed_body(statusCode))]
      });
    }

    return interaction.editReply({
      embeds: [utils.successEmbed(
        REPORT.success_title,
        REPORT.success_body(displayName),
        REPORT.success_fields(reason)
      )]
    });
  }
};
