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
- Environment: `DISCORD_TOKEN` (titkos bot token)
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

## Kaszinó modul
- A kaszinó a Moderátor Bot része, külön `casino.js` modullal.
- Nyilvános panel: `/kaszino-panel` (minden szervertag használhatja).
- Saját egyenleg: `/kaszino-egyenleg`.
- 1v1 kihívás: `/kaszino-parbaj ellenfel tet jatek` – a kihívott elfogadhatja vagy elutasíthatja; elfogadáskor mindkét féltől levonja az azonos tétet, a győztes kapja a teljes potot, döntetlennél visszajár a tét.
- Bajnokság: `/kaszino-bajnoksag letrehozas` (100–5 000 kredit nevezési díj), `/kaszino-bajnoksag csatlakozas`, `/kaszino-bajnoksag statusz`, `/kaszino-bajnoksag inditas`. Kieséses, 2–8 fős verseny; a teljes nevezési díj a bajnoké.
- Admin: `/kaszino-admin egyenleg` és `/kaszino-admin statusz`.
- Játékok: slot, rulett, blackjack, kocka, fej/írás; közös többjátékos rulett (max. 10 fő); 1v1 kihívás kockával vagy pénzfeldobással; 2–8 fős kieséses bajnokság.
- Kezdő egyenleg: 10 000 virtuális kredit; napi bónusz: 1 000 kredit.
- A kaszinó adatai külön `casino.json` fájlban, a `DATA_DIR` alatt tárolódnak (Railway esetén a tartós `/data` volume-on).
- A kreditek ingyenesek, nem vásárolhatók és nem válthatók valódi pénzre.
