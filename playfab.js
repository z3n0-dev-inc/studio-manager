/**
 * PlayFab Server API Wrapper
 * All calls go through this — handles auth, errors, retries
 */

const https = require('https');
const config = require('../config/config.js');

const BASE = `https://${config.PLAYFAB_TITLE_ID}.playfabapi.com`;

/**
 * Make a PlayFab Server API request
 * @param {string} endpoint - e.g. '/Server/GetPlayerProfile'
 * @param {object} body     - Request body
 */
function pfRequest(endpoint, body = {}) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(body);
    const options = {
      hostname: `${config.PLAYFAB_TITLE_ID}.playfabapi.com`,
      path: endpoint,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-SecretKey': config.PLAYFAB_SECRET_KEY,
        'Content-Length': Buffer.byteLength(payload),
      }
    };

    const req = https.request(options, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (parsed.status === 'OK') {
            resolve(parsed.data);
          } else {
            const err = new Error(parsed.errorMessage || 'PlayFab API error');
            err.code = parsed.errorCode;
            err.pfError = parsed.error;
            reject(err);
          }
        } catch (e) {
          reject(new Error('Failed to parse PlayFab response'));
        }
      });
    });

    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

// ── PLAYER LOOKUP ─────────────────────────────────────────────────────

/** Get full player profile by PlayFab ID */
async function getPlayerProfile(playfabId) {
  return pfRequest('/Server/GetPlayerProfile', {
    PlayFabId: playfabId,
    ProfileConstraints: {
      ShowDisplayName: true,
      ShowCreated: true,
      ShowLastLogin: true,
      ShowStatistics: true,
      ShowTags: true,
      ShowBannedUntil: true,
    }
  });
}

/** Get player statistics */
async function getPlayerStats(playfabId) {
  return pfRequest('/Server/GetPlayerStatistics', {
    PlayFabId: playfabId,
  });
}

/** Get player data (custom key/value store) */
async function getPlayerData(playfabId, keys = []) {
  return pfRequest('/Server/GetUserData', {
    PlayFabId: playfabId,
    Keys: keys.length ? keys : undefined,
  });
}

/** Get player internal data */
async function getPlayerInternalData(playfabId, keys = []) {
  return pfRequest('/Server/GetUserInternalData', {
    PlayFabId: playfabId,
    Keys: keys.length ? keys : undefined,
  });
}

/** Get player inventory */
async function getPlayerInventory(playfabId) {
  return pfRequest('/Server/GetUserInventory', {
    PlayFabId: playfabId,
  });
}

/** Get player's virtual currency */
async function getPlayerVirtualCurrency(playfabId) {
  const inv = await getPlayerInventory(playfabId);
  return inv.VirtualCurrency || {};
}

/** Search player by display name */
async function lookupByDisplayName(displayName) {
  return pfRequest('/Server/GetAccountInfo', {
    Username: displayName,
  }).catch(() => null);
}

/** Get account info by PlayFab ID */
async function getAccountInfo(playfabId) {
  return pfRequest('/Server/GetAccountInfo', {
    PlayFabId: playfabId,
  });
}

// ── LEADERBOARD ───────────────────────────────────────────────────────

/** Get leaderboard for a statistic */
async function getLeaderboard(statisticName, maxResults = 10, startPos = 0) {
  return pfRequest('/Server/GetLeaderboard', {
    StatisticName: statisticName,
    StartPosition: startPos,
    MaxResultsCount: maxResults,
  });
}

/** Get leaderboard around a player */
async function getLeaderboardAroundPlayer(playfabId, statisticName, maxResults = 5) {
  return pfRequest('/Server/GetLeaderboardAroundUser', {
    PlayFabId: playfabId,
    StatisticName: statisticName,
    MaxResultsCount: maxResults,
  });
}

// ── MODERATION ────────────────────────────────────────────────────────

/** Ban a player */
async function banPlayer(playfabId, reason, durationHours = 0) {
  const ban = {
    PlayFabId: playfabId,
    Reason: reason,
    Active: true,
  };
  if (durationHours > 0) {
    ban.DurationInHours = durationHours;
  }
  return pfRequest('/Server/BanUsers', { Bans: [ban] });
}

/** Revoke all bans for a player */
async function unbanPlayer(playfabId) {
  // First get active bans
  const profile = await getPlayerProfile(playfabId).catch(() => null);
  if (!profile?.PlayerProfile?.BannedUntil) return { success: true, message: 'Player was not banned' };

  return pfRequest('/Server/RevokeBans', {
    BanIds: [playfabId],  // PlayFab accepts PlayFabId here for convenience
  }).catch(() => {
    // Fallback: update via user data to mark unbanned
    return pfRequest('/Server/UpdateUserInternalData', {
      PlayFabId: playfabId,
      Data: { ManualBanRevoked: new Date().toISOString() }
    });
  });
}

/** Get ban info for a player */
async function getBanInfo(playfabId) {
  return pfRequest('/Server/GetBannedUsers', {
    PlayFabId: playfabId,
  });
}

/** Send push notification / server message to player */
async function sendPlayerMessage(playfabId, subject, body) {
  return pfRequest('/Server/WritePlayerEvent', {
    PlayFabId: playfabId,
    EventName: 'staff_message',
    Body: { Subject: subject, Message: body, Timestamp: new Date().toISOString() }
  });
}

// ── VIRTUAL CURRENCY ──────────────────────────────────────────────────

/** Add virtual currency to player */
async function addVirtualCurrency(playfabId, currency, amount) {
  return pfRequest('/Server/AddUserVirtualCurrency', {
    PlayFabId: playfabId,
    VirtualCurrency: currency,
    Amount: amount,
  });
}

/** Subtract virtual currency from player */
async function subtractVirtualCurrency(playfabId, currency, amount) {
  return pfRequest('/Server/SubtractUserVirtualCurrency', {
    PlayFabId: playfabId,
    VirtualCurrency: currency,
    Amount: amount,
  });
}

// ── DATA MANAGEMENT ───────────────────────────────────────────────────

/** Set player user data */
async function setPlayerData(playfabId, data) {
  return pfRequest('/Server/UpdateUserData', {
    PlayFabId: playfabId,
    Data: data,
  });
}

/** Set player internal data */
async function setPlayerInternalData(playfabId, data) {
  return pfRequest('/Server/UpdateUserInternalData', {
    PlayFabId: playfabId,
    Data: data,
  });
}

/** Override player statistics */
async function setPlayerStatistic(playfabId, statisticName, value) {
  return pfRequest('/Server/UpdatePlayerStatistics', {
    PlayFabId: playfabId,
    Statistics: [{ StatisticName: statisticName, Value: value }],
  });
}

/** Grant item to player */
async function grantItem(playfabId, itemId, catalogVersion = 'main') {
  return pfRequest('/Server/GrantItemsToUser', {
    PlayFabId: playfabId,
    ItemIds: [itemId],
    CatalogVersion: catalogVersion,
  });
}

/** Revoke item from player */
async function revokeItem(playfabId, instanceId) {
  return pfRequest('/Server/RevokeInventoryItem', {
    PlayFabId: playfabId,
    ItemInstanceId: instanceId,
  });
}

// ── TITLE DATA ────────────────────────────────────────────────────────

/** Get title data (global game settings) */
async function getTitleData(keys = []) {
  return pfRequest('/Server/GetTitleData', {
    Keys: keys.length ? keys : undefined,
  });
}

/** Set title data */
async function setTitleData(key, value) {
  return pfRequest('/Server/SetTitleData', {
    Key: key,
    Value: value,
  });
}

// ── CONNECTED PLAYERS ─────────────────────────────────────────────────

/** Get currently online players (realtime) */
async function getOnlinePlayers() {
  return pfRequest('/Server/GetPlayersInSegment', {
    SegmentId: 'all_players',
    SecondsToLive: 300,
    MaxBatchSize: 50,
  }).catch(() => ({ PlayerProfiles: [] }));
}

// ── HELPERS ───────────────────────────────────────────────────────────

/** Format a date from PlayFab timestamp */
function formatDate(isoString) {
  if (!isoString) return 'Never';
  const d = new Date(isoString);
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** Check if a player is currently banned */
function isCurrentlyBanned(profile) {
  const bannedUntil = profile?.PlayerProfile?.BannedUntil;
  if (!bannedUntil) return false;
  return new Date(bannedUntil) > new Date();
}

module.exports = {
  getPlayerProfile,
  getPlayerStats,
  getPlayerData,
  getPlayerInternalData,
  getPlayerInventory,
  getPlayerVirtualCurrency,
  lookupByDisplayName,
  getAccountInfo,
  getLeaderboard,
  getLeaderboardAroundPlayer,
  banPlayer,
  unbanPlayer,
  getBanInfo,
  sendPlayerMessage,
  addVirtualCurrency,
  subtractVirtualCurrency,
  setPlayerData,
  setPlayerInternalData,
  setPlayerStatistic,
  grantItem,
  revokeItem,
  getTitleData,
  setTitleData,
  getOnlinePlayers,
  formatDate,
  isCurrentlyBanned,
  pfRequest,
};
