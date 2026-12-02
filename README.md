# CREEP VoiceGuard 2

English: A smaller Discord voice bot. It stays online, sits in one voice channel, reconnects if it drops, and posts status to a log channel. No loudness filter and no recording. Node.js 22 and Discord.js 14.

Sade ses botu. İşi botu çevrimiçi tutmak, tek bir ses kanalında kalmak ve log kanalına durum yazmak.

## Çalıştırma

```bash
npm install --omit=optional
cp .env.example .env
npm run doctor
npm run check
npm start
```

pm2:

```bash
npm run pm2:start
npm run pm2:save
```

Token ve ID'ler yalnızca `.env` içinde durur. VDS notu: `VDS-KURULUM.md`.

## Lisans

MIT. Metin `LICENSE` dosyasında.
