require('dotenv').config();
module.exports = {
  DISCORD_TOKEN:      process.env.DISCORD_TOKEN,
  CLIENT_ID:          process.env.CLIENT_ID,

  PLAYFAB_TITLE_ID:   process.env.PLAYFAB_TITLE_ID,
  PLAYFAB_SECRET_KEY: process.env.PLAYFAB_SECRET_KEY,

  STAFF_ROLE_IDS: (process.env.STAFF_ROLE_IDS || '').split(',').map(s => s.trim()).filter(Boolean),
  OWNER_ROLE_IDS: (process.env.OWNER_ROLE_IDS || '').split(',').map(s => s.trim()).filter(Boolean),
  OWNER_USER_IDS: (process.env.OWNER_USER_IDS || '').split(',').map(s => s.trim()).filter(Boolean),

  LOG_CHANNEL_ID:   process.env.LOG_CHANNEL_ID,
  REPORT_WEBHOOK:   process.env.REPORT_WEBHOOK,
  CATALOG_VERSION:  process.env.CATALOG_VERSION || 'VenomSnake_v1',

  // Maps Discord role IDs to PlayFab item IDs for /update_cosmetics
  // Format in .env: COSMETIC_ROLE_MAP=roleId1:itemId1,roleId2:itemId2
  COSMETIC_ROLE_MAP: Object.fromEntries(
    (process.env.COSMETIC_ROLE_MAP || '').split(',')
      .map(s => s.trim()).filter(Boolean)
      .map(pair => pair.split(':').map(p => p.trim()))
      .filter(p => p.length === 2)
  ),

  BOT_STATUS_TYPE: process.env.BOT_STATUS_TYPE || 'Playing',
  BOT_STATUS_TEXT: process.env.BOT_STATUS_TEXT || 'VENOM Snake',

  DB_PATH: process.env.DB_PATH || './data/links.json',
};
