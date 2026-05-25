import { config, getMissingConfig } from '../src/config.js';

const errors = [];
const warnings = [];

for (const key of getMissingConfig()) {
  errors.push(`${key} eksik.`);
}

const major = Number(process.versions.node.split('.')[0]);
if (major < 22) {
  errors.push(`Node.js 22+ gerekli. Su an: ${process.version}`);
}

if (config.voiceChannelId && !/^\d+$/.test(config.voiceChannelId)) {
  errors.push('VOICE_CHANNEL_ID sadece Discord kanal ID olmali.');
}

if (config.logChannelId && !/^\d+$/.test(config.logChannelId)) {
  warnings.push('LOG_CHANNEL_ID bos degil ama Discord kanal ID gibi gorunmuyor.');
}

if (config.watchdogIntervalMs < 10000) {
  warnings.push('WATCHDOG_INTERVAL_MS cok dusuk, rate limit riskini artirabilir.');
}

for (const warning of warnings) {
  console.warn(`[UYARI] ${warning}`);
}

if (errors.length > 0) {
  for (const error of errors) {
    console.error(`[HATA] ${error}`);
  }
  process.exit(1);
}

console.log('VoiceGuard2 doctor temiz.');
console.log(`Version: ${process.env.npm_package_version || 'local'}`);
console.log(`Voice channel: ${config.voiceChannelId}`);
console.log(`Log channel: ${config.logChannelId || 'yok'}`);
