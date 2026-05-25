import {
  ActivityType,
  ChannelType,
  Client,
  EmbedBuilder,
  Events,
  GatewayIntentBits,
  PermissionFlagsBits,
  SlashCommandBuilder
} from 'discord.js';
import {
  entersState,
  getVoiceConnection,
  joinVoiceChannel,
  VoiceConnectionStatus
} from '@discordjs/voice';
import { createRequire } from 'node:module';
import { config, getMissingConfig } from './config.js';

const require = createRequire(import.meta.url);
const packageInfo = require('../package.json');

const PUBLIC_VERSION = 'Version 2';
const ACTIVITY_TEXT = `CREEP VoiceGuard2 | ${PUBLIC_VERSION}`;
const commands = [
  new SlashCommandBuilder()
    .setName('voice-status')
    .setDescription('VoiceGuard durumunu gosterir.'),
  new SlashCommandBuilder()
    .setName('voice-reconnect')
    .setDescription('VoiceGuard botunu ses kanalina yeniden baglar.'),
  new SlashCommandBuilder()
    .setName('voice-log-test')
    .setDescription('Log kanalina test mesaji gonderir.')
].map((command) => command.toJSON());

const missing = getMissingConfig();
if (missing.length > 0) {
  console.error(`Eksik .env ayarlari: ${missing.join(', ')}`);
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

let reconnectTimer = null;
let watchdogTimer = null;
let lastVoiceError = '';
let lastVoiceErrorAt = 0;
let lastReadyAt = null;
let activeVoiceChannel = null;
let suppressDestroyedReconnect = false;

client.once(Events.ClientReady, async () => {
  lastReadyAt = new Date();
  console.log(`[ready] ${client.user.tag} aktif | ${PUBLIC_VERSION} (${packageInfo.version})`);

  client.user.setPresence({
    status: 'online',
    activities: [{ name: ACTIVITY_TEXT, type: ActivityType.Watching }]
  });

  await registerCommands();
  await connectVoice('startup');
  startWatchdog();
  await logToAllGuilds('VoiceGuard2 aktif', [
    `${client.user.tag} calisiyor.`,
    `Surum: ${PUBLIC_VERSION} (${packageInfo.version})`,
    `Ses kanali: ${config.voiceChannelId}`,
    `Log kanali: ${config.logChannelId}`
  ].join('\n'), 0x57f287);
});

client.on(Events.ShardDisconnect, (event, shardId) => {
  console.error(`[shard:disconnect] shard=${shardId} code=${event?.code || 'unknown'}`);
});

client.on(Events.ShardReconnecting, (shardId) => {
  console.warn(`[shard:reconnecting] shard=${shardId}`);
});

client.on(Events.ShardResume, async (_replayed, shardId) => {
  console.log(`[shard:resume] shard=${shardId}`);
  scheduleReconnect('shard resume');
});

client.on(Events.Error, (error) => {
  console.error('[client:error]', error);
});

client.on(Events.Warn, (warning) => {
  console.warn('[client:warn]', warning);
});

client.on(Events.VoiceStateUpdate, (oldState, newState) => {
  if (newState.id !== client.user?.id && oldState.id !== client.user?.id) return;

  const oldChannel = oldState.channelId || 'none';
  const newChannel = newState.channelId || 'none';
  console.log(`[voice-state] ${oldChannel} -> ${newChannel}`);

  if (newState.id === client.user?.id && newState.channelId !== config.voiceChannelId) {
    scheduleReconnect('bot voice state changed');
  }
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  try {
    if (interaction.commandName === 'voice-status') {
      await interaction.reply({ embeds: [buildStatusEmbed(interaction.guild)], ephemeral: true });
      return;
    }

    if (interaction.commandName === 'voice-reconnect') {
      assertAdmin(interaction);
      await interaction.deferReply({ ephemeral: true });
      await forceReconnect('slash command');
      await interaction.editReply('Ses baglantisi yeniden denendi.');
      return;
    }

    if (interaction.commandName === 'voice-log-test') {
      assertAdmin(interaction);
      await sendLog(interaction.guild, 'VoiceGuard2 log testi', `${interaction.user.tag} test mesaji gonderdi.`, 0xf5b301, true);
      await interaction.reply({ content: 'Log test mesaji gonderildi.', ephemeral: true });
    }
  } catch (error) {
    console.error('[interaction:error]', error);
    const payload = { content: `Hata: ${error.message}`, ephemeral: true };
    if (interaction.deferred || interaction.replied) await interaction.editReply(payload);
    else await interaction.reply(payload);
  }
});

client.on(Events.MessageCreate, async (message) => {
  if (!message.guild || message.author.bot) return;

  const content = normalizeCommand(message.content);
  if (!['!voice', '!durum', '!version', '!surum', '!reconnect', '!join', '!logtest'].includes(content)) return;

  try {
    if (['!voice', '!durum', '!version', '!surum'].includes(content)) {
      await message.reply({ embeds: [buildStatusEmbed(message.guild)] });
      return;
    }

    if (!isAdminMessage(message)) {
      await message.reply('Bu komutu kullanma yetkin yok.');
      return;
    }

    if (['!reconnect', '!join'].includes(content)) {
      await forceReconnect(`text command by ${message.author.tag}`);
      await message.reply('Ses baglantisi yeniden denendi.');
      return;
    }

    if (content === '!logtest') {
      await sendLog(message.guild, 'VoiceGuard2 log testi', `${message.author.tag} test mesaji gonderdi.`, 0xf5b301, true);
      await message.reply('Log test mesaji gonderildi.');
    }
  } catch (error) {
    console.error('[message:error]', error);
    await message.reply(`Hata: ${error.message}`).catch(() => null);
  }
});

process.on('unhandledRejection', (error) => {
  console.error('[unhandledRejection]', error);
});

process.on('uncaughtException', (error) => {
  console.error('[uncaughtException]', error);
  scheduleReconnect('uncaught exception');
});

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

client.login(config.token);

async function registerCommands() {
  const targets = [];

  if (config.guildId) {
    const guild = await client.guilds.fetch(config.guildId).catch((error) => {
      console.error(`[commands] GUILD_ID okunamadi: ${error.message}`);
      return null;
    });
    if (guild) targets.push(guild);
  }

  if (targets.length === 0) {
    targets.push(...client.guilds.cache.values());
  }

  for (const guild of targets) {
    try {
      await guild.commands.set(commands);
      console.log(`[commands] ${guild.name} komutlari kaydedildi (${commands.length})`);
    } catch (error) {
      console.error(`[commands:error] ${guild.name}: ${error.message}`);
    }
  }
}

async function connectVoice(reason) {
  let channel;

  try {
    channel = await client.channels.fetch(config.voiceChannelId);
    if (!channel || ![ChannelType.GuildVoice, ChannelType.GuildStageVoice].includes(channel.type)) {
      throw new Error(`VOICE_CHANNEL_ID ses kanali degil: ${config.voiceChannelId}`);
    }

    const existing = getVoiceConnection(channel.guild.id);
    const botVoiceChannelId = channel.guild.members.me?.voice?.channelId || null;
    if (existing?.state.status === VoiceConnectionStatus.Ready && botVoiceChannelId === channel.id) {
      activeVoiceChannel = channel;
      return existing;
    }

    if (existing) {
      suppressDestroyedReconnect = true;
      existing.destroy();
    }

    console.log(`[voice] baglaniyor: ${channel.name} (${channel.id}) | reason=${reason}`);
    const connection = joinVoiceChannel({
      channelId: channel.id,
      guildId: channel.guild.id,
      adapterCreator: channel.guild.voiceAdapterCreator,
      selfDeaf: config.selfDeaf,
      selfMute: config.selfMute
    });

    bindConnectionEvents(connection, channel);
    await entersState(connection, VoiceConnectionStatus.Ready, config.voiceJoinTimeoutMs);
    activeVoiceChannel = channel;
    lastVoiceError = '';
    console.log(`[voice] aktif: ${channel.name}`);
    await sendLog(channel.guild, 'Ses baglantisi aktif', `Bot <#${channel.id}> kanalina baglandi.\nSebep: ${reason}`, 0x57f287);
    return connection;
  } catch (error) {
    const guild = channel?.guild || client.guilds.cache.first();
    console.error(`[voice:error] ${error.message}`);
    if (guild) await logVoiceError(guild, error.message);
    scheduleReconnect(`voice error: ${error.message}`);
    return null;
  }
}

function bindConnectionEvents(connection, channel) {
  connection.on('stateChange', (oldState, newState) => {
    console.log(`[voice:state] ${oldState.status} -> ${newState.status}`);
  });

  connection.on(VoiceConnectionStatus.Disconnected, async () => {
    console.warn('[voice] disconnected');
    try {
      await Promise.race([
        entersState(connection, VoiceConnectionStatus.Signalling, 5000),
        entersState(connection, VoiceConnectionStatus.Connecting, 5000)
      ]);
    } catch {
      connection.destroy();
      scheduleReconnect('voice disconnected');
    }
  });

  connection.on(VoiceConnectionStatus.Destroyed, () => {
    console.warn('[voice] destroyed');
    activeVoiceChannel = null;
    if (suppressDestroyedReconnect) {
      suppressDestroyedReconnect = false;
      return;
    }
    scheduleReconnect('voice destroyed');
  });

  connection.on(VoiceConnectionStatus.Ready, () => {
    activeVoiceChannel = channel;
    console.log('[voice] ready event');
  });
}

function startWatchdog() {
  if (watchdogTimer) clearInterval(watchdogTimer);

  watchdogTimer = setInterval(() => {
    void checkVoiceHealth('watchdog');
  }, config.watchdogIntervalMs);
  watchdogTimer.unref();
}

async function checkVoiceHealth(reason) {
  const channel = await client.channels.fetch(config.voiceChannelId).catch(() => null);
  const guild = channel?.guild || client.guilds.cache.first();
  const connection = guild ? getVoiceConnection(guild.id) : null;
  const botChannelId = guild?.members.me?.voice?.channelId || null;

  if (connection?.state.status === VoiceConnectionStatus.Ready && botChannelId === config.voiceChannelId) return;

  console.warn(`[watchdog] ses sagliksiz | conn=${connection?.state.status || 'none'} botChannel=${botChannelId || 'none'}`);
  await connectVoice(reason);
}

function scheduleReconnect(reason) {
  if (reconnectTimer) return;

  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    void forceReconnect(reason);
  }, config.reconnectDelayMs);
  reconnectTimer.unref();
}

async function forceReconnect(reason) {
  const guild = activeVoiceChannel?.guild || client.guilds.cache.first();
  if (guild) {
    const existing = getVoiceConnection(guild.id);
    if (existing) {
      suppressDestroyedReconnect = true;
      existing.destroy();
    }
  }

  await connectVoice(reason);
}

function normalizeCommand(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');
}

async function logVoiceError(guild, message) {
  const now = Date.now();
  if (message === lastVoiceError && now - lastVoiceErrorAt < config.logCooldownMs) return;

  lastVoiceError = message;
  lastVoiceErrorAt = now;
  await sendLog(
    guild,
    'Ses baglantisi sorunu',
    [
      message,
      `Ses kanali: <#${config.voiceChannelId}>`,
      'Bot rolunde kanali gorme ve baglanma izni olmali.',
      'Bot otomatik yeniden deneyecek.'
    ].join('\n'),
    0xff5c5c
  );
}

function buildStatusEmbed(guild) {
  const connection = guild ? getVoiceConnection(guild.id) : null;
  const botChannelId = guild?.members.me?.voice?.channelId || 'none';
  const uptimeSeconds = Math.floor(process.uptime());

  return new EmbedBuilder()
    .setColor(connection?.state.status === VoiceConnectionStatus.Ready ? 0x57f287 : 0xffc857)
    .setTitle('CREEP VoiceGuard2 Durum')
    .setDescription(`${PUBLIC_VERSION} (${packageInfo.version})`)
    .addFields(
      { name: 'Bot', value: client.user?.tag || 'unknown', inline: true },
      { name: 'Ses durumu', value: connection?.state.status || 'none', inline: true },
      { name: 'Botun oldugu kanal', value: botChannelId === 'none' ? 'none' : `<#${botChannelId}>`, inline: true },
      { name: 'Hedef ses kanali', value: `<#${config.voiceChannelId}>`, inline: true },
      { name: 'Log kanali', value: config.logChannelId ? `<#${config.logChannelId}>` : 'yok', inline: true },
      { name: 'Uptime', value: `${uptimeSeconds}s`, inline: true },
      { name: 'Son ready', value: lastReadyAt ? lastReadyAt.toLocaleString('tr-TR') : 'yok', inline: false }
    )
    .setTimestamp();
}

async function sendLog(guild, title, description, color = 0xf5b301, force = false) {
  if (!guild || !config.logChannelId) {
    console.log(`[log:${title}] ${description}`);
    return false;
  }

  const channel = await guild.channels.fetch(config.logChannelId).catch((error) => {
    console.error(`[log:fetch:error] ${config.logChannelId}: ${error.message}`);
    return null;
  });

  if (!channel || !channel.isTextBased()) {
    console.error(`[log:error] log kanali bulunamadi/yazi kanali degil: ${config.logChannelId}`);
    return false;
  }

  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .setDescription(String(description || 'Detay yok').slice(0, 4000))
    .setFooter({ text: `${ACTIVITY_TEXT} | ${new Date().toLocaleString('tr-TR')}` })
    .setTimestamp();

  await channel.send({ embeds: [embed] }).catch((error) => {
    console.error(`[log:send:error] ${error.message}`);
  });

  if (force) console.log(`[log:sent] ${title}`);
  return true;
}

async function logToAllGuilds(title, description, color) {
  for (const guild of client.guilds.cache.values()) {
    await sendLog(guild, title, description, color);
  }
}

function assertAdmin(interaction) {
  if (config.adminIds.includes(interaction.user.id)) return;
  if (interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) return;
  throw new Error('Bu komutu kullanma yetkin yok.');
}

function isAdminMessage(message) {
  if (config.adminIds.includes(message.author.id)) return true;
  return message.member?.permissions?.has(PermissionFlagsBits.Administrator) || false;
}

async function shutdown(signal) {
  console.log(`[shutdown] ${signal}`);
  if (watchdogTimer) clearInterval(watchdogTimer);
  if (reconnectTimer) clearTimeout(reconnectTimer);

  for (const guild of client.guilds.cache.values()) {
    const connection = getVoiceConnection(guild.id);
    if (connection) connection.destroy();
  }

  await client.destroy();
  process.exit(0);
}
