const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const pf    = require('../playfab.js');
const utils = require('../utils.js');

const STATS = {
  score:  'BestScore',
  kills:  'TotalKills',
  games:  'GamesPlayed',
};

const MEDALS = ['🥇','🥈','🥉','4️⃣','5️⃣','6️⃣','7️⃣','8️⃣','9️⃣','🔟'];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('leaderboard')
    .setDescription('View the VENOM game leaderboard')
    .addStringOption(o => o
      .setName('type')
      .setDescription('What to rank by')
      .setRequired(false)
      .addChoices(
        { name: '🏆 Best Score',   value: 'score' },
        { name: '💀 Total Kills',  value: 'kills' },
        { name: '🎮 Games Played', value: 'games' },
      )
    )
    .addIntegerOption(o => o
      .setName('top')
      .setDescription('How many entries (max 10)')
      .setRequired(false)
      .setMinValue(3)
      .setMaxValue(10)
    ),

  async execute(interaction) {
    await interaction.deferReply();

    const type    = interaction.options.getString('type') || 'score';
    const topN    = Math.min(interaction.options.getInteger('top') || 10, 10);
    const statKey = STATS[type];

    const typeLabels = { score: '🏆 Best Score', kills: '💀 Total Kills', games: '🎮 Games Played' };

    let lb;
    try {
      lb = await pf.getLeaderboard(statKey, topN);
    } catch (err) {
      return interaction.editReply({ embeds: [utils.errorEmbed('Failed', err.message)] });
    }

    const entries = lb?.Leaderboard || [];
    if (!entries.length) {
      return interaction.editReply({ embeds: [utils.infoEmbed('No Data', 'No leaderboard data yet!')] });
    }

    const lines = entries.map((e, i) =>
      `${MEDALS[i] || `**${i+1}.**`}  **${e.DisplayName || 'Unknown'}** — ${e.StatValue.toLocaleString()}`
    );

    const embed = new EmbedBuilder()
      .setColor(utils.COLORS.gold)
      .setTitle(`${typeLabels[type]}  Leaderboard`)
      .setDescription(lines.join('\n'))
      .setFooter({ text: `VENOM Multiplayer Snake • Top ${topN}` })
      .setTimestamp();

    return interaction.editReply({ embeds: [embed] });
  }
};
