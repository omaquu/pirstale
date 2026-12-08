# Pirstalen käyttö- ja julkaisuohje

Pelaajasivu, korttipaja ja OBS-overlay julkaistaan GitHub Pagesissa. Peli-API ja yhteinen SQLite-tietokanta toimivat HP705:n Proxmox-kontissa `pirstale`. GitHubin `PIRSTALE_HOSTED_API_BASE` osoittaa osoitteeseen `https://pirstale-api.omaquu.com`.

## Pelaa ja testaa

| Näkymä | Osoite |
| --- | --- |
| Pelaajasivu | [Pirstale](https://omaquu.github.io/pirstale/play/) |
| Pelin wiki | [Peliwiki](https://omaquu.github.io/pirstale/play/#wiki) |
| Korttipaja | [Korttipaja](https://omaquu.github.io/pirstale/korttipaja/) |
| OBS | [Läpinäkyvä raidipöytä](https://omaquu.github.io/pirstale/overlay/?obs=1) |
| Raidipöydän testit | [Testipöytä ja Dev-paneeli](https://omaquu.github.io/pirstale/overlay/?preview=1) |
| Raidien ylläpito | [Admin](https://omaquu.github.io/pirstale/admin/) |

Lisää OBS:ään selainlähde, käytä taulukon OBS-osoitetta ja aseta poiminta-alueeksi 1920 × 1080 tai oman lähetyksesi koko. Testipöydässä voit tarkistaa areenat, kameran ja efektit ennen julkaisua.

## Paikallinen kehitys

Aja komennot repon juuressa. HP705 käyttää Node 24:ää, joten käytä samaa versiota palvelinmuutosten testaamiseen.

```powershell
npm ci
npm run dev
```

Avaa [paikallinen testipöytä](http://127.0.0.1:5173/overlay/?preview=1). Vite käynnistää paikallisen työpajapalvelimen. Paikallinen testaus käyttää omaa pelitilaansa.

## Julkaisu ja kirjautuminen

1. **Selain.** `main`-haaran muutokset käynnistävät [Pages-julkaisun](.github/workflows/pages.yml). Tarkista Actionsin tulos. Selain tarvitsee julkaisussa `PIRSTALE_HOSTED_API_BASE`-asetuksen, jotta pelaajat käyttävät yhteistä peliä.
2. **Peli-API ja pelisäännöt.** Aja `npm run build:worker` ja `node --test server/*.test.mjs`, vie testattu versio HP705:n konttiin ja tarkista palvelu sekä SQLite [palvelinohjeen](docs/pirstale-palvelin.md#tarkistus-ja-p%C3%A4ivitys) mukaan. `build:worker` tarkistaa yhteisen TypeScript-API:n. Cloudflare Worker ja D1 kuuluvat aiempaan taustatoteutukseen.
3. **Twitch ja Kick.** Määritä OAuth-tunnukset kontin `/etc/pirstale/hosted-api.env`-tiedostossa. Rekisteröity paluuosoite on `https://omaquu.github.io/pirstale/play/`. Tarkista asetukset ja kirjautuminen [palvelinohjeesta](docs/pirstale-palvelin.md#twitch--ja-kick-kirjautuminen).

### Twitch Extension

Twitchin upotetussa paneelissa on oma `TWITCH_EXT_SECRET`-asetus HP705:n ympäristötiedostossa. Rakenna paneeli silloin, kun haluat julkaista uuden laajennusversion.

```powershell
$env:VITE_API_BASE = "https://pirstale-api.omaquu.com"
npm run build:twitch
Compress-Archive -Path 'dist-twitch/*' -DestinationPath 'pirstale-twitch-ext.zip' -Force
Remove-Item Env:VITE_API_BASE
```

Lataa ZIP laajennuksen versiolle [Twitch Developer Consolessa](https://dev.twitch.tv/console/extensions). Koonti sisältää `panel.html`, `mobile.html`, `config.html` ja `video_overlay.html`. Tarkista esikatselussa, että laajennus lataa pelitiedot HP705:n API:sta.

## Bossit ja peliareenat

| Työ | Mistä aloitat |
| --- | --- |
| Valmiin bossin ja hyökkäysten liittäminen peliin | [Raidibossin toteutusohje](docs/raidbossin-integrointi.md) |
| Bossin malli, liikkeet, hyökkäykset ja osumat | [Bossit ja korttiareenat](docs/areenat-ja-bossit.md) |
| Uusi raidiareena, 12 korttipaikkaa, valot ja kamera | [Gaussian-raidikartan rakentaminen](docs/gaussian-raidikartan-opas.md) |
| Gaussian-splat-pinnat, geometria ja pikselöinti | [Gaussian-kohtauksen resepti](docs/splat-kohtauksen-resepti.md) |
| Agentin työjärjestys, lähdekoodin polut ja julkaisutarkistukset | [AGENTS.md](AGENTS.md) |

Suorat esikatselut löytyvät [Iki-Turson meripöydälle](https://omaquu.github.io/pirstale/overlay/?preview=1&boss=iki-turso), [Varjolukin luolaan](https://omaquu.github.io/pirstale/overlay/?preview=1&boss=spider) ja [Kalman testipöydälle](https://omaquu.github.io/pirstale/overlay/?preview=1&boss=kalma). Uusi bossi tarkistetaan esikatselussa ennen kuin se lisätään viralliseen kiertoon.
