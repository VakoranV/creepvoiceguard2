# Windows VDS Kurulum

## 1. Node.js ve Git

PowerShell'i Administrator ac:

```powershell
node -v
git --version
```

Node yoksa Node.js 22 LTS kur.

## 2. Botu indir

```powershell
cd C:\Users\Administrator
git clone https://github.com/VakoranV/creepvoiceguard2.git
cd creepvoiceguard2
```

## 3. Ayarlari yap

```powershell
npm install --omit=optional
Copy-Item .env.example .env
notepad .env
```

`.env` icinde token ve ses kanali dogru olsun:

```env
DISCORD_TOKEN=BOT_TOKEN
VOICE_CHANNEL_ID=SES_KANALI_ID
LOG_CHANNEL_ID=1504565309338812677
```

## 4. Baslat

```powershell
npm run doctor
npm run check
npm run audit
npm run pm2:start
npm run pm2:save
```

## 5. Kontrol

Discord'da:

```text
!version
!voice
!logtest
```

VDS'te:

```powershell
npm run pm2:logs
```

## Guncelleme

```powershell
cd C:\Users\Administrator\creepvoiceguard2
git fetch origin
git reset --hard origin/main
npm install --omit=optional
npm run doctor
npm run check
npm run audit
npm run pm2:restart
```

Eger klasoru baska yere kurduysan `cd` yolunu ona gore degistir.
