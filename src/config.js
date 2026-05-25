import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function parseNumber(value, fallback, { min, max } = {}) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  if (Number.isFinite(min) && parsed < min) return min;
  if (Number.isFinite(max) && parsed > max) return max;
  return parsed;
}

function parseList(value) {
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function unique(values) {
  return [...new Set(values.map((value) => String(value || '').trim()).filter(Boolean))];
}

const defaultAdminIds = [
  '382572937187819523',
  '1213669166922334228',
  '905510931709165639'
];

export const config = Object.freeze({
  rootDir,
  token: process.env.DISCORD_TOKEN || process.env.BOT_TOKEN || '',
  guildId: process.env.GUILD_ID || '',
  voiceChannelId: process.env.VOICE_CHANNEL_ID || '1364705606191022204',
  logChannelId: process.env.LOG_CHANNEL_ID || process.env.ADMIN_LOG_CHANNEL_ID || '1504565309338812677',
  adminIds: unique([...defaultAdminIds, ...parseList(process.env.ADMIN_IDS || process.env.MODERATOR_IDS)]),
  voiceJoinTimeoutMs: parseNumber(process.env.VOICE_JOIN_TIMEOUT_MS, 45000, { min: 5000, max: 120000 }),
  reconnectDelayMs: parseNumber(process.env.RECONNECT_DELAY_MS, 10000, { min: 1000, max: 120000 }),
  watchdogIntervalMs: parseNumber(process.env.WATCHDOG_INTERVAL_MS, 30000, { min: 5000, max: 300000 }),
  logCooldownMs: parseNumber(process.env.LOG_COOLDOWN_MS, 60000, { min: 10000, max: 600000 }),
  selfDeaf: String(process.env.SELF_DEAF || 'true').toLowerCase() !== 'false',
  selfMute: String(process.env.SELF_MUTE || 'true').toLowerCase() !== 'false'
});

export function getMissingConfig() {
  const missing = [];
  if (!config.token) missing.push('DISCORD_TOKEN');
  if (!config.voiceChannelId) missing.push('VOICE_CHANNEL_ID');
  return missing;
}
