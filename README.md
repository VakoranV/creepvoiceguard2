# CREEP VoiceGuard2

Sifirdan yazilmis sade Discord ses botu. Tek isi botu online tutmak, belirlenen ses kanalinda kalmak, cikarsa geri girmek ve log kanalina durum atmaktir.

## Ozellikler

- `Version 2` activity yazisi
- Belirlenen ses kanalina otomatik girme
- 30 saniyelik watchdog ile ses durumunu kontrol etme
- Sesten cikarsa eski voice connection'i temizleyip geri baglanma
- Discord shard reconnect/resume olaylarinda yeniden baglanma
- Log kanalina aktif/hata/test mesajlari
- PM2 ile VDS restart sonrasi tekrar acilma
- Slash komutlar ve metin fallback komutlari

## Kurulum

```powershell
npm install --omit=optional
Copy-Item .env.example .env
notepad .env
npm run doctor
npm run check
npm run audit
npm run pm2:start
npm run pm2:save
```

## .env

```env
DISCORD_TOKEN=BOT_TOKEN
GUILD_ID=
VOICE_CHANNEL_ID=1364705606191022204
LOG_CHANNEL_ID=1504565309338812677
ADMIN_IDS=382572937187819523,1213669166922334228,905510931709165639
VOICE_JOIN_TIMEOUT_MS=45000
RECONNECT_DELAY_MS=10000
WATCHDOG_INTERVAL_MS=30000
LOG_COOLDOWN_MS=60000
SELF_DEAF=true
SELF_MUTE=true
```

`GUILD_ID` bos kalabilir. Yazarsan slash komutlar o sunucuya daha hizli kaydolur.

## Komutlar

Slash:

- `/voice-status`
- `/voice-reconnect`
- `/voice-log-test`

Metin fallback:

- `!voice`
- `!durum`
- `!version`
- `!join`
- `!reconnect`
- `!logtest`

`!join`, `!reconnect`, `!logtest`, `/voice-reconnect`, `/voice-log-test` sadece `ADMIN_IDS` listesindeki kisiler veya Discord Administrator yetkisi olanlar icindir.

## VDS Guncelleme

```powershell
cd "C:\Users\Administrator\creepvoiceguard2"
git pull
npm install --omit=optional
npm run doctor
npm run check
npm run audit
npm run pm2:restart
```

Eger ilk kurulumda klasor farkliysa kendi klasor yolunu kullan.

## Izinler

Bot rolune sunucuda ve hedef ses kanalinda sunlari ver:

- View Channel
- Connect
- Speak gerekmez ama sorun cikarsa verilebilir
- Send Messages ve Embed Links log kanali icin gerekir

Bot sesten cikarsa log kanalinda nedenini gormelisin. En yaygin hata `Missing Access`: bot hedef ses kanalini goremiyor veya baglanamiyor demektir.
