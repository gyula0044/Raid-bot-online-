# ROB RUN HUNGARY – Moderátor Bot

Magyar nyelvű, több Discord-szervert támogató moderációs bot Discord.js 14 alapon.

## Parancsok
- `/warn`, `/warnings`, `/clearwarns`
- `/timeout`, `/untimeout`
- `/kick`, `/ban`, `/tempban`, `/unban`
- `/purge`, `/lock`, `/unlock`, `/slowmode`
- `/userinfo`, `/history`, `/modstats`

## Railway telepítés
- Build: `npm install`
- Start: `npm start`
- Environment: `DISCORD_TOKEN` vagy `BOT_TOKEN` (titkos bot token)
- Persistent Volume: mount `/data`
- Opcionális: `DATA_DIR=/data`

A figyelmeztetések és moderációs esetek Discord-szerverenként külön tárolódnak.

## Discord jogosultságok
OAuth2 scope: `bot`, `applications.commands`.
Szükséges jogosultságok: View Channels, Send Messages, Embed Links, Read Message History, Moderate Members, Kick Members, Ban Members, Manage Messages, Manage Channels. A bot rangja legyen a moderálandó rangok felett.

## Megjegyzések
- Időtartam formátuma: `10m`, `2h`, `1d`; Discord timeout maximum 28 nap.
- Az ideiglenes kitiltások lejáratát a bot 30 másodpercenként ellenőrzi.
- A webes vezérlőpult beállítási API-ja még nincs összekötve ezzel a bottal.
- A `DISCORD_TOKEN` soha ne kerüljön GitHubra.
