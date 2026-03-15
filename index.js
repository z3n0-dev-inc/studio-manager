require('dotenv').config();

/**
 * Z3N0 Bot — Discord + PlayFab Integration
 */

const { Client, GatewayIntentBits, Collection, REST, Routes, ActivityType } = require('discord.js');
const fs   = require('fs');
const path = require('path');
const config = require('./config/config.js');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.MessageContent,
  ]
});

client.commands = new Collection();

// ── LOAD COMMANDS (handles single exports and arrays) ──────────────────
const commandFiles = fs.readdirSync(path.join(__dirname, 'src/commands'))
  .filter(f => f.endsWith('.js'));

for (const file of commandFiles) {
  const exported = require(`./src/commands/${file}`);
  const cmds = Array.isArray(exported) ? exported : [exported];
  for (const cmd of cmds) {
    if (cmd.data && cmd.execute) {
      client.commands.set(cmd.data.name, cmd);
      console.log(`  ✓ /${cmd.data.name}`);
    }
  }
}

// ── REGISTER SLASH COMMANDS ────────────────────────────────────────────
async function registerCommands() {
  const rest = new REST({ version: '10' }).setToken(config.DISCORD_TOKEN);
  const commandData = [...client.commands.values()].map(c => c.data.toJSON());
  try {
    console.log('\n🔄 Registering slash commands...');
    await rest.put(Routes.applicationCommands(config.CLIENT_ID), { body: commandData });
    console.log(`✅ Registered ${commandData.length} slash commands\n`);
  } catch (err) {
    console.error('❌ Command registration failed:', err.message);
  }
}

client.once('ready', async () => {
  console.log(`\n╔══════════════════════════════╗`);
  console.log(`║  Z3N0 BOT — ONLINE           ║`);
  console.log(`║  Tag: ${(client.user.tag).padEnd(22)}║`);
  console.log(`╚══════════════════════════════╝\n`);
  client.user.setPresence({
    activities: [{ name: config.BOT_STATUS_TEXT, type: ActivityType[config.BOT_STATUS_TYPE] || ActivityType.Playing }],
    status: 'online',
  });
  await registerCommands();
});

client.on('interactionCreate', async interaction => {
  if (!interaction.isChatInputCommand()) return;
  const command = client.commands.get(interaction.commandName);
  if (!command) return;
  try {
    await command.execute(interaction, client);
  } catch (err) {
    console.error(`Error in /${interaction.commandName}:`, err);
    const msg = { content: '❌ Something went wrong.', ephemeral: true };
    if (interaction.replied || interaction.deferred) await interaction.followUp(msg);
    else await interaction.reply(msg);
  }
});

client.login(config.DISCORD_TOKEN).catch(err => {
  console.error('❌ Login failed:', err.message);
  process.exit(1);
});
