/**
 * Z3N0 Bot Config — reads from .env file
 * Edit .env to change settings, NOT this file
 */
module.exports = {
  DISCORD_TOKEN:      process.env.DISCORD_TOKEN,
  CLIENT_ID:          process.env.CLIENT_ID,

  PLAYFAB_TITLE_ID:   process.env.PLAYFAB_TITLE_ID,
  PLAYFAB_SECRET_KEY: process.env.PLAYFAB_SECRET_KEY,

  STAFF_ROLE_IDS: (process.env.STAFF_ROLE_IDS || '').split(',').map(s => s.trim()).filter(Boolean),
  OWNER_ROLE_IDS: (process.env.OWNER_ROLE_IDS || '').split(',').map(s => s.trim()).filter(Boolean),
  OWNER_USER_IDS: (process.env.OWNER_USER_IDS || '').split(',').map(s => s.trim()).filter(Boolean),

  LOG_CHANNEL_ID: process.env.LOG_CHANNEL_ID,
  REPORT_WEBHOOK: process.env.REPORT_WEBHOOK,

  BOT_STATUS_TYPE: process.env.BOT_STATUS_TYPE || 'Playing',
  BOT_STATUS_TEXT: process.env.BOT_STATUS_TEXT || '/help | VENOM Snake',

  DB_PATH: './data/links.json',
};
