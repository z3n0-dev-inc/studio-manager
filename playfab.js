/**
 * PlayFab Server API Wrapper
 */

const https = require('https');
const config = require('../config/config.js');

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

async function getPlayerStats(playfabId) {
  return pfRequest('/Server/GetPlayerStatistics', { PlayFabId: playfabId });
}

async function getPlayerData(playfabId, keys = []) {
  return pfRequest('/Server/GetUserData', {
    PlayFabId: playfabId,
    Keys: keys.length ? keys : undefined,
  });
}

async function getPlayerInternalData(playfabId, keys = []) {
  return pfRequest('/Server/GetUserInternalData', {
    PlayFabId: playfabId,
    Keys: keys.length ? keys : undefined,
  });
}

async function getPlayerInventory(playfabId) {
  return pfRequest('/Server/GetUserInventory', { PlayFabId: playfabId });
}

async function getPlayerVirtualCurrency(playfabId) {
  const inv = await getPlayerInventory(playfabId);
  return inv.VirtualCurrency || {};
}

async function getAccountInfo(playfabId) {
  return pfRequest('/Server/GetAccountInfo', { PlayFabId: playfabId });
}

/**
 * Resolve a username/display-name/PlayFabId string to a { playfabId, displayName } object.
 * Tries in order:
 *   1. Bare PlayFab ID (hex, 14-16 chars)
 *   2. GetAccountInfo by Username (login username)
 *   3. GetAccountInfo by TitleDisplayName (in-game name — THIS is what players set)
 * Returns null if nothing matched.
 */
async function resolvePlayer(query) {
  const q = query.trim();

  // 1. Looks like a raw PlayFab ID
  if (/^[A-F0-9]{14,16}$/i.test(q)) {
    try {
      const result = await getPlayerProfile(q.toUpperCase());
      return {
        playfabId:   q.toUpperCase(),
        displayName: result?.PlayerProfile?.DisplayName || q.toUpperCase(),
      };
    } catch { /* fall through */ }
  }

  // 2. Try as PlayFab login username
  try {
    const result = await pfRequest('/Server/GetAccountInfo', { Username: q });
    if (result?.AccountInfo?.PlayFabId) {
      return {
        playfabId:   result.AccountInfo.PlayFabId,
        displayName: result.AccountInfo.TitleInfo?.DisplayName
                  || result.AccountInfo.Username
                  || result.AccountInfo.PlayFabId,
      };
    }
  } catch { /* fall through */ }

  // 3. Try as in-game display name (TitleDisplayName)
  try {
    const result = await pfRequest('/Server/GetAccountInfo', { TitleDisplayName: q });
    if (result?.AccountInfo?.PlayFabId) {
      return {
        playfabId:   result.AccountInfo.PlayFabId,
        displayName: result.AccountInfo.TitleInfo?.DisplayName
                  || result.AccountInfo.Username
                  || result.AccountInfo.PlayFabId,
      };
    }
  } catch { /* fall through */ }

  return null;
}

// ── LEADERBOARD ───────────────────────────────────────────────────────

async function getLeaderboard(statisticName, maxResults = 10, startPos = 0) {
  return pfRequest('/Server/GetLeaderboard', {
    StatisticName: statisticName,
    StartPosition: startPos,
    MaxResultsCount: maxResults,
  });
}

async function getLeaderboardAroundPlayer(playfabId, statisticName, maxResults = 5) {
  return pfRequest('/Server/GetLeaderboardAroundUser', {
    PlayFabId: playfabId,
    StatisticName: statisticName,
    MaxResultsCount: maxResults,
  });
}

// ── MODERATION ────────────────────────────────────────────────────────

async function banPlayer(playfabId, reason, durationHours = 0) {
  const ban = { PlayFabId: playfabId, Reason: reason, Active: true };
  if (durationHours > 0) ban.DurationInHours = durationHours;
  return pfRequest('/Server/BanUsers', { Bans: [ban] });
}

/**
 * Unban — fetches real ban IDs first then revokes them.
 * PlayFab RevokeBans requires actual BanId strings, not PlayFabIds.
 */
async function unbanPlayer(playfabId) {
  const bansResult = await pfRequest('/Server/GetBannedUsers', { PlayFabId: playfabId }).catch(() => null);
  const activeBans = (bansResult?.BanData || []).filter(b => b.Active);
  if (!activeBans.length) {
    return { success: false, message: 'No active bans found.' };
  }
  await pfRequest('/Server/RevokeBans', { BanIds: activeBans.map(b => b.BanId) });
  return { success: true };
}

async function getBanInfo(playfabId) {
  return pfRequest('/Server/GetBannedUsers', { PlayFabId: playfabId });
}

// ── VIRTUAL CURRENCY ──────────────────────────────────────────────────

async function addVirtualCurrency(playfabId, currency, amount) {
  return pfRequest('/Server/AddUserVirtualCurrency', {
    PlayFabId: playfabId, VirtualCurrency: currency, Amount: amount,
  });
}

async function subtractVirtualCurrency(playfabId, currency, amount) {
  return pfRequest('/Server/SubtractUserVirtualCurrency', {
    PlayFabId: playfabId, VirtualCurrency: currency, Amount: amount,
  });
}

// ── DATA MANAGEMENT ───────────────────────────────────────────────────

async function setPlayerData(playfabId, data) {
  return pfRequest('/Server/UpdateUserData', { PlayFabId: playfabId, Data: data });
}

async function setPlayerInternalData(playfabId, data) {
  return pfRequest('/Server/UpdateUserInternalData', { PlayFabId: playfabId, Data: data });
}

async function setPlayerStatistic(playfabId, statisticName, value) {
  return pfRequest('/Server/UpdatePlayerStatistics', {
    PlayFabId: playfabId,
    Statistics: [{ StatisticName: statisticName, Value: value }],
  });
}

async function grantItem(playfabId, itemId, catalogVersion = 'main') {
  return pfRequest('/Server/GrantItemsToUser', {
    PlayFabId: playfabId, ItemIds: [itemId], CatalogVersion: catalogVersion,
  });
}

async function revokeItem(playfabId, instanceId) {
  return pfRequest('/Server/RevokeInventoryItem', {
    PlayFabId: playfabId, ItemInstanceId: instanceId,
  });
}

// ── TITLE DATA ────────────────────────────────────────────────────────

async function getTitleData(keys = []) {
  return pfRequest('/Server/GetTitleData', { Keys: keys.length ? keys : undefined });
}

async function setTitleData(key, value) {
  return pfRequest('/Server/SetTitleData', { Key: key, Value: value });
}

// ── HELPERS ───────────────────────────────────────────────────────────

function formatDate(isoString) {
  if (!isoString) return 'Never';
  const d = new Date(isoString);
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function isCurrentlyBanned(profile) {
  const bannedUntil = profile?.PlayerProfile?.BannedUntil;
  if (!bannedUntil) return false;
  return new Date(bannedUntil) > new Date();
}

module.exports = {
  pfRequest,
  getPlayerProfile, getPlayerStats, getPlayerData, getPlayerInternalData,
  getPlayerInventory, getPlayerVirtualCurrency, getAccountInfo,
  resolvePlayer,
  getLeaderboard, getLeaderboardAroundPlayer,
  banPlayer, unbanPlayer, getBanInfo,
  addVirtualCurrency, subtractVirtualCurrency,
  setPlayerData, setPlayerInternalData, setPlayerStatistic,
  grantItem, revokeItem,
  getTitleData, setTitleData,
  formatDate, isCurrentlyBanned,
};
