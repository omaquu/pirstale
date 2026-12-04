# Pirstalen pelaajapäivitys

## 1. Korttipaja ja 3D-hahmot

| Paikka | Hahmon vähimmäisharvinaisuus |
| --- | --- |
| Ase | Common |
| Asu | Common |
| Lasit | Uncommon |
| Korvat | Rare |
| Häntä | Epic |
| Siivet | Legendary |

- Käytä samaa paikkajärjestystä kortin kasvoilla, Korttipajassa ja palvelimen validoinnissa. Käytä tallennetun hahmon harvinaisuutta palvelimella.
- Piirrä Legendary-esineisiin kultainen reunahehku. Anna Unique-esineille punainen tai elementtikohtainen tehoste. Vaihda yläosa ja housut yhdessä.
- Piirrä loppuun käytettyyn korttiin keskirepeämä ja kohdista varusteneliöiden hitboxit käpertyneen kortin projektioon.

## 2. Taistelu ja Twitch

- Arvo aloittaja kerran d6-nopalla ja näytä tulos taistelun aikajanalla. Käsittele pelaajat pöytäpaikkojen järjestyksessä vasemmalta oikealle.
- Kytke Salamanuoli jousen laukaisuanimaatioon ja korjaa Liekkiviillon nimi muotoon Liekkiviilto.
- Näytä omalla pelaajakortilla HP, kilpi, ultimate, buffit, debuffit ja henkilökohtainen taisteluloki. Vie tapahtumat samalta aikajanalta OBS:ään, Twitchiin ja pelaajasivulle.

## 3. Hahmopakat ja pelaajasivu

- Tee viidestä hahmopakasta omia tuotteitaan. Teemat ovat Cyberpunk (neon ja scifi), Streamer (moderni pelaaja ja some), Vaporwave (värikäs 90-luvun retro), Dark (gootti) ja Neko.
- Säilytä pakalla pysyvä tunniste ja julkaisutila. Kierrosta poistetun pakan voi edelleen avata omasta varastosta tai ostaa toiselta pelaajalta. Estä sen saaminen uutena kaupasta, raidista tai hedelmäpelistä.
- Tee pelaajasivulle taistelun seuranta, oman kortin lähetys, kauppa, huutokauppa ja hedelmäpelihuone.
- Hedelmäpeli maksaa yhden pelissä ansaitun kultakolikon. Palvelin arvotuttaa häviön tai voiton. Yleisin voitto on kulta, sitten varustekorttipakka ja harvinaisimpana hahmokorttipakka.
- Toteuta ostot, listaukset ja voitot D1:ssä niin, että saman pyynnön uusinta palauttaa alkuperäisen tuloksen ja samanaikaiset pyynnöt eivät voi käyttää saldoa tai pakkaa kahdesti.

## 4. Tarkistus

- Aja node --test server/player-update.test.mjs. Tarkista kaikki kuusi harvinaisuutta, vanhat tallennukset, käpertyneen kortin hover, molemmat aloittajat sekä yksittäis- ja alueiskut lokissa.
- Aja sovelluksen ja Workerin käännökset sekä Twitch-paketointi. Testaa D1-siirtymät paikallisesti ennen julkaisua.

## Käyttöönotto

- Pelaajasivu on `/play`. Twitchin paneeli ja mobiiliversio avautuvat samaan pelaajanäkymään.
- Aseta GitHub Pagesin repositoriomuuttujaksi `VITE_API_BASE` Cloudflare Workerisi URL-osoitteella. Käytä samaa arvoa Twitch-koonnissa.
- Tarkista D1-tietokannan tunniste `wrangler.jsonc`-tiedostossa. Aja D1-migraatiot kohdetietokantaan ennen Worker-julkaisua. Worker-migraatio luo raidia koordinoivan Durable Objectin.
- Twitch-ylläpito käyttää Twitchin extension-tunnistetta. Tavallisen selaimen Admin-paneelin avain on Worker-salaisuus `PIRSTALE_ADMIN_TOKEN`.
- Käsittele vanhojen selainprofiilien tunnisteet käyttöönottotestissä. Aiempi julkinen taisteluvastaus sisälsi ne. Uudessa vastauksessa näkyy vain pöytäpaikan tunniste, ja omalle pelaajalle palautetaan oma paikka erillisessä profiilivastauksessa.
- Kaupassa uusi hahmopakka maksaa 2 pelikolikkoa ja huutokaupassa myyjä asettaa kiinteän hinnan. Hedelmäpelin voittojakauma on 35 % kultaa, 8 % varustepakka, 2 % hahmopakka ja 55 % häviö.
- Kolme kirsikkaa maksaa 0,50 kultaa, kolme sitruunaa 0,80, kolme kelloa 2 ja kolme kolikkoa 3. Palvelin palauttaa voittosumman ja rullien kuvakkeet samassa kuitissa.
- Poista pakka uudesta kierrosta asettamalla katalogissa `active: false`. Jo jaetut pakat säilyvät avattavina ja vaihdettavina.
