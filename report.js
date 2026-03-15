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
    .setDescription('Report a player — sends full PlayFab info to staff')
    .addStringOption(o => o.setName('target').setDescription('PlayFab ID, in-game username, or @Discord mention').setRequired(true))
    .addStringOption(o => o.setName('reason').setDescription('What did they do?').setRequired(true)),

  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });

    const targetStr = interaction.options.getString('target').trim();
    const reason    = interaction.options.getString('reason').trim();

    let playfabId = null;
    const mention = targetStr.match(/^<@!?(\d+)>$/);
    if (mention) {
      playfabId = db.getPlayfabId(mention[1]);
      if (!playfabId) return interaction.editReply({ embeds: [utils.errorEmbed(REPORT.not_linked_title, REPORT.not_linked_body(mention[1]))] });
    } else if (/^[A-F0-9]{14,16}$/i.test(targetStr)) {
      playfabId = targetStr.toUpperCase();
    } else {
      try {
        const r = await pf.pfRequest('/Server/GetAccountInfo', { Username: targetStr });
        if (r?.AccountInfo?.PlayFabId) playfabId = r.AccountInfo.PlayFabId;
      } catch {}
      if (!playfabId) {
        try {
          const r = await pf.pfRequest('/Server/GetAccountInfo', { TitleDisplayName: targetStr });
          if (r?.AccountInfo?.PlayFabId) playfabId = r.AccountInfo.PlayFabId;
        } catch {}
      }
    }

    if (!playfabId) {
      return interaction.editReply({ embeds: [utils.errorEmbed(REPORT.not_found_title, REPORT.not_found_body(targetStr))] });
    }

    let profile, stats, data;
    try {
      [profile, stats, data] = await Promise.all([
        pf.getPlayerProfile(playfabId),
        pf.getPlayerStats(playfabId),
        pf.getPlayerData(playfabId, ['role', 'vc', 'warn_count']),
      ]);
    } catch (err) {
      return interaction.editReply({ embeds: [utils.errorEmbed(REPORT.fetch_failed_title, err.message)] });
    }

    const f           = REPORT.webhook_fields;
    const p           = profile?.PlayerProfile;
    const displayName = p?.DisplayName || playfabId;
    const banned      = pf.isCurrentlyBanned(profile);
    const role        = data?.Data?.role?.Value || 'player';
    const coins       = data?.Data?.vc?.Value || '0';
    const warns       = data?.Data?.warn_count?.Value || '0';
    const lastLogin   = p?.LastLogin ? `<t:${Math.floor(new Date(p.LastLogin).getTime()/1000)}:R>` : 'Unknown';
    const created     = p?.Created ? new Date(p.Created).toLocaleDateString() : 'Unknown';
    const statMap     = {};
    for (const s of (stats?.Statistics || [])) statMap[s.StatisticName] = s.Value;
    const linkedDiscord = db.getDiscordId(playfabId);

    const webhookBody = {
      embeds: [{
        title: REPORT.webhook_title,
        color: COLORS.report,
        fields: [
          { name: f.reported_player, value: `**${displayName}**`,                                                          inline: true  },
          { name: f.role,            value: role.charAt(0).toUpperCase() + role.slice(1),                                  inline: true  },
          { name: f.banned,          value: banned ? '**YES**' : 'No',                                                     inline: true  },
          { name: f.playfab_id,      value: `\`${playfabId}\``,                                                            inline: false },
          { name: f.discord,         value: linkedDiscord ? `<@${linkedDiscord}>` : 'Not linked',                          inline: true  },
          { name: f.account_created, value: created,                                                                       inline: true  },
          { name: f.last_login,      value: lastLogin,                                                                     inline: true  },
          { name: f.best_score,      value: (statMap['BestScore']   || 0).toLocaleString(),                                inline: true  },
          { name: f.total_kills,     value: (statMap['TotalKills']  || 0).toLocaleString(),                                inline: true  },
          { name: f.games_played,    value: (statMap['GamesPlayed'] || 0).toLocaleString(),                                inline: true  },
          { name: f.coins,           value: parseInt(coins).toLocaleString(),                                              inline: true  },
          { name: f.prior_warnings,  value: warns,                                                                         inline: true  },
          { name: f.reason,          value: reason,                                                                        inline: false },
          { name: f.reported_by,     value: `<@${interaction.user.id}> (${interaction.user.tag})`,                        inline: true  },
          { name: f.source,          value: `${interaction.guild?.name || 'DM'} — #${interaction.channel?.name || '?'}`,  inline: true  },
        ],
        footer: { text: REPORT.webhook_footer },
        timestamp: new Date().toISOString(),
      }]
    };

    const statusCode = await sendWebhook(webhookBody);
    if (statusCode < 200 || statusCode >= 300) {
      return interaction.editReply({ embeds: [utils.errorEmbed(REPORT.webhook_failed_title, REPORT.webhook_failed_body(statusCode))] });
    }

    await utils.logAction(
      interaction.client, 'REPORT',
      `**${displayName}** reported by <@${interaction.user.id}>\n**Reason:** ${reason}`,
      interaction.user.tag,
      `${displayName} (\`${playfabId}\`)`
    );

    return interaction.editReply({
      embeds: [utils.successEmbed(
        REPORT.success_title,
        REPORT.success_body(displayName),
        REPORT.success_fields(reason)
      )]
    });
  }
};
