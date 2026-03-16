/**
 * Owner commands — troll, cosmetics, admin fun
 * All require owner role
 */

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db     = require('./db.js');
const pf     = require('./playfab.js');
const utils  = require('./utils.js');
const config = require('./config.js');

// ── Helpers ───────────────────────────────────────────────────────────

async function resolvePlayer(targetStr) {
  let playfabId = null, displayName = null;

  const mention = targetStr.match(/^<@!?(\d+)>$/);
  if (mention) {
    playfabId = db.getPlayfabId(mention[1]);
    if (!playfabId) return { error: "That user hasn't linked their account." };
  }

  if (!playfabId && /^[A-F0-9]{14,16}$/i.test(targetStr)) {
    playfabId = targetStr.toUpperCase();
  }

  if (!playfabId) {
    try {
      const r = await pf.pfRequest('/Server/GetAccountInfo', { TitleDisplayName: targetStr });
      if (r?.AccountInfo?.PlayFabId) {
        playfabId   = r.AccountInfo.PlayFabId;
        displayName = r.AccountInfo.TitleInfo?.DisplayName || targetStr;
      }
    } catch {}
  }

  if (!playfabId) {
    try {
      const r = await pf.pfRequest('/Server/GetAccountInfo', { Username: targetStr });
      if (r?.AccountInfo?.PlayFabId) {
        playfabId   = r.AccountInfo.PlayFabId;
        displayName = r.AccountInfo.TitleInfo?.DisplayName || targetStr;
      }
    } catch {}
  }

  if (!playfabId) return { error: `No player found: \`${targetStr}\`` };

  try {
    const profile = await pf.getPlayerProfile(playfabId);
    displayName = displayName || profile?.PlayerProfile?.DisplayName || playfabId;
    return { playfabId, displayName, profile };
  } catch {
    return { error: `Player \`${playfabId}\` not found.` };
  }
}

const ALL_SKINS = [
  'skin_red','skin_blue','skin_purple','skin_orange','skin_gold',
  'skin_rainbow','skin_void','skin_galaxy','skin_inferno','skin_toxic',
  'skin_pink','skin_cyan','skin_owner','skin_owner2','skin_owner3',
];
const ALL_TRAILS = [
  'trail_sparkle','trail_smoke','trail_fire','trail_lightning','trail_hearts',
  'trail_owner','trail_owner2','trail_star',
];
const ALL_KILLS = [
  'kill_shatter','kill_explosion','kill_vortex','kill_coins','kill_thunder',
  'kill_owner','kill_owner2',
];

// ── /giveall — give every cosmetic to a player ────────────────────────
const giveAll = {
  data: new SlashCommandBuilder()
    .setName('giveall')
    .setDescription('[OWNER] Give every cosmetic to a player')
    .addStringOption(o => o.setName('player').setDescription('Display name, PlayFab ID, or @mention').setRequired(true)),

  async execute(interaction) {
    if (!await utils.requireOwner(interaction)) return;
    await interaction.deferReply({ ephemeral: true });

    const { playfabId, displayName, error } = await resolvePlayer(interaction.options.getString('player'));
    if (error) return interaction.editReply({ embeds: [utils.errorEmbed('Not Found', error)] });

    const allItems = [...ALL_SKINS, ...ALL_TRAILS, ...ALL_KILLS];
    let granted = 0, failed = 0;

    for (const item of allItems) {
      try {
        await pf.pfRequest('/Server/GrantItemsToUser', {
          PlayFabId: playfabId,
          ItemIds: [item],
          CatalogVersion: 'VenomSnake_v1',
        });
        granted++;
      } catch { failed++; }
    }

    return interaction.editReply({
      embeds: [utils.successEmbed(
        'All Cosmetics Granted',
        `**${displayName}** got everything.`,
        [
          { name: 'Granted', value: `${granted}`, inline: true },
          { name: 'Failed',  value: `${failed}`,  inline: true },
        ]
      )]
    });
  }
};

// ── /wipe — wipe a player's inventory ────────────────────────────────
const wipe = {
  data: new SlashCommandBuilder()
    .setName('wipe')
    .setDescription("[OWNER] Wipe a player's entire inventory")
    .addStringOption(o => o.setName('player').setDescription('Display name, PlayFab ID, or @mention').setRequired(true)),

  async execute(interaction) {
    if (!await utils.requireOwner(interaction)) return;
    await interaction.deferReply({ ephemeral: true });

    const { playfabId, displayName, error } = await resolvePlayer(interaction.options.getString('player'));
    if (error) return interaction.editReply({ embeds: [utils.errorEmbed('Not Found', error)] });

    let inv;
    try {
      inv = await pf.getPlayerInventory(playfabId);
    } catch (err) {
      return interaction.editReply({ embeds: [utils.errorEmbed('Failed', err.message)] });
    }

    const items = inv?.Inventory || [];
    let wiped = 0;
    for (const item of items) {
      try {
        await pf.pfRequest('/Server/RevokeInventoryItem', {
          PlayFabId: playfabId,
          ItemInstanceId: item.ItemInstanceId,
        });
        wiped++;
      } catch {}
    }

    return interaction.editReply({
      embeds: [utils.successEmbed('Inventory Wiped', `**${displayName}**'s inventory cleared.`, [
        { name: 'Items Removed', value: `${wiped}`, inline: true }
      ])]
    });
  }
};

// ── /setcoins — set a player's coin balance ───────────────────────────
const setCoins = {
  data: new SlashCommandBuilder()
    .setName('setcoins')
    .setDescription("[OWNER] Set a player's coin balance")
    .addStringOption(o => o.setName('player').setDescription('Display name, PlayFab ID, or @mention').setRequired(true))
    .addIntegerOption(o => o.setName('amount').setDescription('Coin amount').setRequired(true).setMinValue(0).setMaxValue(9999999)),

  async execute(interaction) {
    if (!await utils.requireOwner(interaction)) return;
    await interaction.deferReply({ ephemeral: true });

    const { playfabId, displayName, error } = await resolvePlayer(interaction.options.getString('player'));
    if (error) return interaction.editReply({ embeds: [utils.errorEmbed('Not Found', error)] });

    const amount = interaction.options.getInteger('amount');

    try {
      // Get current balance first so we can set exactly
      const inv = await pf.getPlayerInventory(playfabId);
      const current = inv?.VirtualCurrency?.CO || 0;
      const diff = amount - current;

      if (diff > 0) {
        await pf.pfRequest('/Server/AddUserVirtualCurrency', {
          PlayFabId: playfabId,
          VirtualCurrency: 'CO',
          Amount: diff,
        });
      } else if (diff < 0) {
        await pf.pfRequest('/Server/SubtractUserVirtualCurrency', {
          PlayFabId: playfabId,
          VirtualCurrency: 'CO',
          Amount: Math.abs(diff),
        });
      }
    } catch (err) {
      return interaction.editReply({ embeds: [utils.errorEmbed('Failed', err.message)] });
    }

    return interaction.editReply({
      embeds: [utils.successEmbed('Coins Set', `**${displayName}** now has **${amount.toLocaleString()}** coins.`)]
    });
  }
};

// ── /addcoins — add coins to a player ────────────────────────────────
const addCoins = {
  data: new SlashCommandBuilder()
    .setName('addcoins')
    .setDescription('[OWNER] Add coins to a player')
    .addStringOption(o => o.setName('player').setDescription('Display name, PlayFab ID, or @mention').setRequired(true))
    .addIntegerOption(o => o.setName('amount').setDescription('How many coins to add').setRequired(true).setMinValue(1).setMaxValue(9999999)),

  async execute(interaction) {
    if (!await utils.requireOwner(interaction)) return;
    await interaction.deferReply({ ephemeral: true });

    const { playfabId, displayName, error } = await resolvePlayer(interaction.options.getString('player'));
    if (error) return interaction.editReply({ embeds: [utils.errorEmbed('Not Found', error)] });

    const amount = interaction.options.getInteger('amount');

    try {
      await pf.pfRequest('/Server/AddUserVirtualCurrency', {
        PlayFabId: playfabId,
        VirtualCurrency: 'CO',
        Amount: amount,
      });
    } catch (err) {
      return interaction.editReply({ embeds: [utils.errorEmbed('Failed', err.message)] });
    }

    return interaction.editReply({
      embeds: [utils.successEmbed('Coins Added', `**+${amount.toLocaleString()}** coins → **${displayName}**`)]
    });
  }
};

// ── /removecoins — take coins from a player ───────────────────────────
const removeCoins = {
  data: new SlashCommandBuilder()
    .setName('removecoins')
    .setDescription('[OWNER] Remove coins from a player')
    .addStringOption(o => o.setName('player').setDescription('Display name, PlayFab ID, or @mention').setRequired(true))
    .addIntegerOption(o => o.setName('amount').setDescription('How many coins to remove').setRequired(true).setMinValue(1).setMaxValue(9999999)),

  async execute(interaction) {
    if (!await utils.requireOwner(interaction)) return;
    await interaction.deferReply({ ephemeral: true });

    const { playfabId, displayName, error } = await resolvePlayer(interaction.options.getString('player'));
    if (error) return interaction.editReply({ embeds: [utils.errorEmbed('Not Found', error)] });

    const amount = interaction.options.getInteger('amount');

    try {
      await pf.pfRequest('/Server/SubtractUserVirtualCurrency', {
        PlayFabId: playfabId,
        VirtualCurrency: 'CO',
        Amount: amount,
      });
    } catch (err) {
      return interaction.editReply({ embeds: [utils.errorEmbed('Failed', err.message)] });
    }

    return interaction.editReply({
      embeds: [utils.successEmbed('Coins Removed', `**-${amount.toLocaleString()}** coins from **${displayName}**`)]
    });
  }
};

// ── /setstats — manually set a player's stats ────────────────────────
const setStats = {
  data: new SlashCommandBuilder()
    .setName('setstats')
    .setDescription("[OWNER] Set a player's stats")
    .addStringOption(o => o.setName('player').setDescription('Display name, PlayFab ID, or @mention').setRequired(true))
    .addStringOption(o => o
      .setName('stat')
      .setDescription('Which stat to set')
      .setRequired(true)
      .addChoices(
        { name: 'Best Score',   value: 'BestScore'   },
        { name: 'Total Kills',  value: 'TotalKills'  },
        { name: 'Games Played', value: 'GamesPlayed' },
        { name: 'Win Count',    value: 'WinCount'    },
        { name: 'Deaths',       value: 'Deaths'      },
      )
    )
    .addIntegerOption(o => o.setName('value').setDescription('Value to set').setRequired(true).setMinValue(0)),

  async execute(interaction) {
    if (!await utils.requireOwner(interaction)) return;
    await interaction.deferReply({ ephemeral: true });

    const { playfabId, displayName, error } = await resolvePlayer(interaction.options.getString('player'));
    if (error) return interaction.editReply({ embeds: [utils.errorEmbed('Not Found', error)] });

    const stat  = interaction.options.getString('stat');
    const value = interaction.options.getInteger('value');

    try {
      await pf.pfRequest('/Server/UpdatePlayerStatistics', {
        PlayFabId: playfabId,
        Statistics: [{ StatisticName: stat, Value: value }],
      });
    } catch (err) {
      return interaction.editReply({ embeds: [utils.errorEmbed('Failed', err.message)] });
    }

    return interaction.editReply({
      embeds: [utils.successEmbed('Stat Set', `**${displayName}**: ${stat} → **${value.toLocaleString()}**`)]
    });
  }
};

// ── /resetstats — wipe all stats for a player ────────────────────────
const resetStats = {
  data: new SlashCommandBuilder()
    .setName('resetstats')
    .setDescription("[OWNER] Reset all stats for a player to 0")
    .addStringOption(o => o.setName('player').setDescription('Display name, PlayFab ID, or @mention').setRequired(true)),

  async execute(interaction) {
    if (!await utils.requireOwner(interaction)) return;
    await interaction.deferReply({ ephemeral: true });

    const { playfabId, displayName, error } = await resolvePlayer(interaction.options.getString('player'));
    if (error) return interaction.editReply({ embeds: [utils.errorEmbed('Not Found', error)] });

    try {
      await pf.pfRequest('/Server/UpdatePlayerStatistics', {
        PlayFabId: playfabId,
        Statistics: [
          { StatisticName: 'BestScore',   Value: 0 },
          { StatisticName: 'TotalKills',  Value: 0 },
          { StatisticName: 'GamesPlayed', Value: 0 },
          { StatisticName: 'WinCount',    Value: 0 },
          { StatisticName: 'Deaths',      Value: 0 },
        ],
      });
    } catch (err) {
      return interaction.editReply({ embeds: [utils.errorEmbed('Failed', err.message)] });
    }

    return interaction.editReply({
      embeds: [utils.successEmbed('Stats Reset', `**${displayName}**'s stats wiped to 0.`)]
    });
  }
};

// ── /giveskin — give a specific skin ─────────────────────────────────
const giveSkin = {
  data: new SlashCommandBuilder()
    .setName('giveskin')
    .setDescription('[OWNER] Give a skin to a player')
    .addStringOption(o => o.setName('player').setDescription('Display name, PlayFab ID, or @mention').setRequired(true))
    .addStringOption(o => o
      .setName('skin')
      .setDescription('Which skin')
      .setRequired(true)
      .addChoices(
        { name: 'Blood Snake',    value: 'skin_red'     },
        { name: 'Ice Serpent',    value: 'skin_blue'    },
        { name: 'Void Crawler',   value: 'skin_purple'  },
        { name: 'Ember',          value: 'skin_orange'  },
        { name: 'Gold Serpent',   value: 'skin_gold'    },
        { name: 'Rainbow',        value: 'skin_rainbow' },
        { name: 'Dark Void',      value: 'skin_void'    },
        { name: 'Galaxy',         value: 'skin_galaxy'  },
        { name: 'Inferno',        value: 'skin_inferno' },
        { name: 'Toxic',          value: 'skin_toxic'   },
        { name: 'Neon Rose',      value: 'skin_pink'    },
        { name: 'Cyber Eel',      value: 'skin_cyan'    },
        { name: 'Owner Gold',     value: 'skin_owner'   },
        { name: 'Owner Obsidian', value: 'skin_owner2'  },
        { name: 'Blood Crown',    value: 'skin_owner3'  },
      )
    ),

  async execute(interaction) {
    if (!await utils.requireOwner(interaction)) return;
    await interaction.deferReply({ ephemeral: true });

    const { playfabId, displayName, error } = await resolvePlayer(interaction.options.getString('player'));
    if (error) return interaction.editReply({ embeds: [utils.errorEmbed('Not Found', error)] });

    const skin = interaction.options.getString('skin');

    try {
      await pf.pfRequest('/Server/GrantItemsToUser', {
        PlayFabId: playfabId,
        ItemIds: [skin],
        CatalogVersion: 'VenomSnake_v1',
      });
    } catch (err) {
      return interaction.editReply({ embeds: [utils.errorEmbed('Failed', err.message)] });
    }

    return interaction.editReply({
      embeds: [utils.successEmbed('Skin Granted', `**${displayName}** received \`${skin}\``)]
    });
  }
};

// ── /givetrail — give a trail ─────────────────────────────────────────
const giveTrail = {
  data: new SlashCommandBuilder()
    .setName('givetrail')
    .setDescription('[OWNER] Give a trail to a player')
    .addStringOption(o => o.setName('player').setDescription('Display name, PlayFab ID, or @mention').setRequired(true))
    .addStringOption(o => o
      .setName('trail')
      .setDescription('Which trail')
      .setRequired(true)
      .addChoices(
        { name: 'Sparkle',     value: 'trail_sparkle'   },
        { name: 'Smoke',       value: 'trail_smoke'     },
        { name: 'Fire',        value: 'trail_fire'      },
        { name: 'Lightning',   value: 'trail_lightning' },
        { name: 'Hearts',      value: 'trail_hearts'    },
        { name: 'Golden Aura', value: 'trail_owner'     },
        { name: 'Void Rift',   value: 'trail_owner2'    },
        { name: 'Stardust',    value: 'trail_star'      },
      )
    ),

  async execute(interaction) {
    if (!await utils.requireOwner(interaction)) return;
    await interaction.deferReply({ ephemeral: true });

    const { playfabId, displayName, error } = await resolvePlayer(interaction.options.getString('player'));
    if (error) return interaction.editReply({ embeds: [utils.errorEmbed('Not Found', error)] });

    const trail = interaction.options.getString('trail');

    try {
      await pf.pfRequest('/Server/GrantItemsToUser', {
        PlayFabId: playfabId,
        ItemIds: [trail],
        CatalogVersion: 'VenomSnake_v1',
      });
    } catch (err) {
      return interaction.editReply({ embeds: [utils.errorEmbed('Failed', err.message)] });
    }

    return interaction.editReply({
      embeds: [utils.successEmbed('Trail Granted', `**${displayName}** received \`${trail}\``)]
    });
  }
};

// ── /givekilleffect — give a kill effect ─────────────────────────────
const giveKillEffect = {
  data: new SlashCommandBuilder()
    .setName('givekilleffect')
    .setDescription('[OWNER] Give a kill effect to a player')
    .addStringOption(o => o.setName('player').setDescription('Display name, PlayFab ID, or @mention').setRequired(true))
    .addStringOption(o => o
      .setName('effect')
      .setDescription('Which kill effect')
      .setRequired(true)
      .addChoices(
        { name: 'Shatter',     value: 'kill_shatter'   },
        { name: 'Explosion',   value: 'kill_explosion' },
        { name: 'Vortex',      value: 'kill_vortex'    },
        { name: 'Coin Shower', value: 'kill_coins'     },
        { name: 'Thunder',     value: 'kill_thunder'   },
        { name: 'Royal Wrath', value: 'kill_owner'     },
        { name: 'Supernova',   value: 'kill_owner2'    },
      )
    ),

  async execute(interaction) {
    if (!await utils.requireOwner(interaction)) return;
    await interaction.deferReply({ ephemeral: true });

    const { playfabId, displayName, error } = await resolvePlayer(interaction.options.getString('player'));
    if (error) return interaction.editReply({ embeds: [utils.errorEmbed('Not Found', error)] });

    const effect = interaction.options.getString('effect');

    try {
      await pf.pfRequest('/Server/GrantItemsToUser', {
        PlayFabId: playfabId,
        ItemIds: [effect],
        CatalogVersion: 'VenomSnake_v1',
      });
    } catch (err) {
      return interaction.editReply({ embeds: [utils.errorEmbed('Failed', err.message)] });
    }

    return interaction.editReply({
      embeds: [utils.successEmbed('Kill Effect Granted', `**${displayName}** received \`${effect}\``)]
    });
  }
};

// ── /lookup — deep lookup on any player ──────────────────────────────
const lookup = {
  data: new SlashCommandBuilder()
    .setName('lookup')
    .setDescription('[OWNER] Full data dump on a player')
    .addStringOption(o => o.setName('player').setDescription('Display name, PlayFab ID, or @mention').setRequired(true)),

  async execute(interaction) {
    if (!await utils.requireOwner(interaction)) return;
    await interaction.deferReply({ ephemeral: true });

    const { playfabId, displayName, profile, error } = await resolvePlayer(interaction.options.getString('player'));
    if (error) return interaction.editReply({ embeds: [utils.errorEmbed('Not Found', error)] });

    let stats, inv, data;
    try {
      [stats, inv, data] = await Promise.all([
        pf.getPlayerStats(playfabId),
        pf.getPlayerInventory(playfabId),
        pf.getPlayerData(playfabId, ['role', 'vc', 'warn_count']),
      ]);
    } catch (err) {
      return interaction.editReply({ embeds: [utils.errorEmbed('Fetch Failed', err.message)] });
    }

    const p         = profile?.PlayerProfile;
    const banned    = pf.isCurrentlyBanned(profile);
    const statMap   = {};
    for (const s of (stats?.Statistics || [])) statMap[s.StatisticName] = s.Value;
    const items     = (inv?.Inventory || []).map(i => i.ItemId).join(', ') || 'None';
    const coins     = inv?.VirtualCurrency?.CO || 0;
    const role      = data?.Data?.role?.Value || 'player';
    const warns     = data?.Data?.warn_count?.Value || '0';
    const lastLogin = p?.LastLogin ? `<t:${Math.floor(new Date(p.LastLogin).getTime()/1000)}:R>` : 'Unknown';
    const created   = p?.Created ? new Date(p.Created).toLocaleDateString() : 'Unknown';
    const linkedDiscord = db.getDiscordId(playfabId);

    const embed = new EmbedBuilder()
      .setColor(banned ? 0xED4245 : 0x5865F2)
      .setTitle(`${displayName}`)
      .addFields(
        { name: 'PlayFab ID',  value: `\`${playfabId}\``,                                   inline: true  },
        { name: 'Discord',     value: linkedDiscord ? `<@${linkedDiscord}>` : 'Not linked',  inline: true  },
        { name: 'Role',        value: role,                                                   inline: true  },
        { name: 'Banned',      value: banned ? 'Yes' : 'No',                                 inline: true  },
        { name: 'Warnings',    value: warns,                                                  inline: true  },
        { name: 'Created',     value: created,                                                inline: true  },
        { name: 'Last Seen',   value: lastLogin,                                              inline: true  },
        { name: 'Coins',       value: coins.toLocaleString(),                                 inline: true  },
        { name: '\u200b',      value: '\u200b',                                               inline: true  },
        { name: 'Kills',       value: (statMap['TotalKills']  || 0).toLocaleString(),         inline: true  },
        { name: 'Best Score',  value: (statMap['BestScore']   || 0).toLocaleString(),         inline: true  },
        { name: 'Games',       value: (statMap['GamesPlayed'] || 0).toLocaleString(),         inline: true  },
        { name: 'Inventory',   value: items.length > 1000 ? items.slice(0, 1000) + '...' : items, inline: false },
      )
      .setFooter({ text: 'Z3N0 · Owner Lookup' })
      .setTimestamp();

    return interaction.editReply({ embeds: [embed] });
  }
};

// ── /announce — send a message to a channel ───────────────────────────
const announce = {
  data: new SlashCommandBuilder()
    .setName('announce')
    .setDescription('[OWNER] Send an announcement embed to a channel')
    .addStringOption(o => o.setName('message').setDescription('What to announce').setRequired(true))
    .addChannelOption(o => o.setName('channel').setDescription('Channel to send to (default: current)').setRequired(false)),

  async execute(interaction) {
    if (!await utils.requireOwner(interaction)) return;

    const message = interaction.options.getString('message');
    const channel = interaction.options.getChannel('channel') || interaction.channel;

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle('Announcement')
      .setDescription(message)
      .setFooter({ text: `Posted by ${interaction.user.tag}` })
      .setTimestamp();

    try {
      await channel.send({ embeds: [embed] });
      await interaction.reply({ embeds: [utils.successEmbed('Sent', `Announcement posted in <#${channel.id}>`)], ephemeral: true });
    } catch (err) {
      await interaction.reply({ embeds: [utils.errorEmbed('Failed', err.message)], ephemeral: true });
    }
  }
};

// ── /warn — add a warning to a player ────────────────────────────────
const warn = {
  data: new SlashCommandBuilder()
    .setName('warn')
    .setDescription('[OWNER] Add a warning to a player')
    .addStringOption(o => o.setName('player').setDescription('Display name, PlayFab ID, or @mention').setRequired(true))
    .addStringOption(o => o.setName('reason').setDescription('Reason for the warning').setRequired(true)),

  async execute(interaction, client) {
    if (!await utils.requireOwner(interaction)) return;
    await interaction.deferReply({ ephemeral: true });

    const { playfabId, displayName, error } = await resolvePlayer(interaction.options.getString('player'));
    if (error) return interaction.editReply({ embeds: [utils.errorEmbed('Not Found', error)] });

    const reason = interaction.options.getString('reason');

    let currentWarns = 0;
    try {
      const data = await pf.getPlayerData(playfabId, ['warn_count']);
      currentWarns = parseInt(data?.Data?.warn_count?.Value || '0');
    } catch {}

    const newWarns = currentWarns + 1;

    try {
      await pf.pfRequest('/Server/UpdateUserData', {
        PlayFabId: playfabId,
        Data: { warn_count: String(newWarns) },
      });
    } catch (err) {
      return interaction.editReply({ embeds: [utils.errorEmbed('Failed', err.message)] });
    }

    await utils.logAction(
      client, 'WARN',
      `**${displayName}** warned\n**Reason:** ${reason}\n**Total warnings:** ${newWarns}`,
      `<@${interaction.user.id}> (${interaction.user.tag})`,
      displayName
    );

    return interaction.editReply({
      embeds: [utils.successEmbed('Warning Issued', `**${displayName}** warned.`, [
        { name: 'Reason',   value: reason,           inline: false },
        { name: 'Warnings', value: `${newWarns}`,    inline: true  },
      ])]
    });
  }
};

// ── /clearwarns — clear all warnings ─────────────────────────────────
const clearWarns = {
  data: new SlashCommandBuilder()
    .setName('clearwarns')
    .setDescription("[OWNER] Clear all warnings for a player")
    .addStringOption(o => o.setName('player').setDescription('Display name, PlayFab ID, or @mention').setRequired(true)),

  async execute(interaction) {
    if (!await utils.requireOwner(interaction)) return;
    await interaction.deferReply({ ephemeral: true });

    const { playfabId, displayName, error } = await resolvePlayer(interaction.options.getString('player'));
    if (error) return interaction.editReply({ embeds: [utils.errorEmbed('Not Found', error)] });

    try {
      await pf.pfRequest('/Server/UpdateUserData', {
        PlayFabId: playfabId,
        Data: { warn_count: '0' },
      });
    } catch (err) {
      return interaction.editReply({ embeds: [utils.errorEmbed('Failed', err.message)] });
    }

    return interaction.editReply({
      embeds: [utils.successEmbed('Warnings Cleared', `**${displayName}**'s warnings reset to 0.`)]
    });
  }
};

module.exports = [
  giveAll, wipe,
  setCoins, addCoins, removeCoins,
  setStats, resetStats,
  giveSkin, giveTrail, giveKillEffect,
  lookup, announce, warn, clearWarns,
];
