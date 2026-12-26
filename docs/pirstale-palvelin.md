# Pirstalen palvelin ja kirjautuminen

GitHub Pages julkaisee [pelaajasivun](https://omaquu.github.io/pirstale/play/) ja [OBS-overlayn](https://omaquu.github.io/pirstale/overlay/). Pelin selainliikenne kulkee [Pirstalen API-osoitteeseen](https://pirstale-api.omaquu.com/api/workshop/table?snapshot=1). HP705:n kontti ajaa peli-API:a ja yhteistä SQLite-tietokantaa. Cloudflare Worker ja D1 kuuluivat aiempaan taustatoteutukseen. Alla kuvatussa HTTPS-kokoonpanossa Cloudflare Tunnel välittää API-pyynnöt konttiin. SQLite ja hallintayhteydet ovat kontin sisällä.

| Kohde | Nykyinen asetus |
| --- | --- |
| Palvelin | HP705, Proxmox-kontti `pirstale` |
| Pelipalvelu | `pirstale-hosted.service`, käyttäjä `pirstale-api`, Node 24 |
| HTTPS-välitys | `pirstale-tunnel.service`, tunnelin nimi `pirstale-hp705` |
| API kontin sisällä | `http://127.0.0.1:8788` |
| Käynnistystiedosto | `/opt/pirstale-hosted/server/hosted-api.mjs` |
| Käytössä oleva SQLite | `/var/lib/pirstale-hosted/preview.sqlite` |
| OAuth-asetukset | `/etc/pirstale/hosted-api.env`, omistaja `root`, oikeudet `0600` |
| Pagesin julkaisuasetus | `PIRSTALE_HOSTED_API_BASE` alkuperäisessä `omaquu/pirstale`-repossa |
| Selaimelle sallittu alkuperä | `https://omaquu.github.io` |

Nimi `preview.sqlite` on käytössä olevan tietokannan tiedostonimi. Se sisältää yhteisen raidin tilan ja pelaajien tallennukset. Korttien ja lootin säännöt tulevat pelikoodista. Aiempi Cloudflare D1 on erillinen tietokanta. GitHub-forkki saa käyttöönsä oman reponsa julkaisuasetukset.

## Tarkistus ja päivitys

Avaa Proxmoxissa `pirstale`-kontin konsoli valtuutetulla hallintaistunnolla. Seuraavat komennot tarkistavat palvelut ja raidin tilan.

```bash
hostname
systemctl is-active pirstale-hosted pirstale-tunnel
curl -fsS -o /dev/null -w 'SQLite API HTTP %{http_code}\n' \
  'http://127.0.0.1:8788/api/workshop/table?snapshot=1'
curl -fsS -o /dev/null -w 'HTTPS API HTTP %{http_code}\n' \
  -H 'Origin: https://omaquu.github.io' \
  'https://pirstale-api.omaquu.com/api/workshop/table?snapshot=1'
journalctl -u pirstale-hosted -u pirstale-tunnel -n 40 --no-pager
```

GitHubin Pages-julkaisu rakentaa selaimen tiedostot. Taustakoodin päivityksessä vie testatun commitin `server`, `worker`, `src` ja muut sen tarvitsemat runtime-tiedostot yhtenä versiona kontin `/opt/pirstale-hosted`-hakemistoon. Säilytä sovellustiedostot `root`-omistuksessa ja anna palvelutunnukselle lukuoikeus. Pidä `/var/lib/pirstale-hosted` ja `/etc/pirstale` erillään koodipaketista. Käynnistä `pirstale-hosted` uudelleen ja aja yllä olevat tarkistukset. Aja ennen julkaisua yhteisen API-koodin tyyppitarkistus `npm run build:worker` ja palvelintestit `node --test server/*.test.mjs`.

SQLite-skeemaa muutettaessa testaa migraatio erillisellä kopiolla ja ota SQLite-varmuuskopio. `scripts/create-hosted-database.mjs` luo uuden tiedoston ja tarkistaa tuonnin eheyden. Käytä sitä uuteen tietokantaan tai testituontiin. Säilytä tuotantotallennukset ja tunnisteet palvelimella.

Pelaajien hallinta vaatii migraation `migrations/0005_player_bans.sql` käytössä olevaan SQLite-tietokantaan ennen API-version käynnistystä. Käytä migraatiota tietokantakopioon ensin ja varmista, että `player_bans`-taulu syntyy. `scripts/update-hp705.sh` edellyttää varmistusvaiheessa jo 0005-kantaa. Päivitys ei poista kortteja. Ylläpidon hyväksytty palvelinpäivitys ottaa käyttöön Kätkön 0.43 ja sulkee vanhan tilan. Tarkista `katko43:true` vastauksessa `/api/workshop/table?drops=1`. Aktivoinnin jälkeen älä palauta Hero-varauksia tuntematonta palvelinta. Katso [vaihto ja palautus](../server/katko43/README.md). Profiilin poistaminen tyhjentää kokoelman, saldon ja avoimet myynnit. Voimassa oleva bänni säilyy erikseen ja sen voi purkaa Adminin Pelaajat-välilehdellä.

## Yhden napin päivitys Admin-paneelista

Ota automaattinen HP705-päivitys käyttöön **yhden kerran** Proxmoxin `pirstale`-kontin root-konsolissa:

```bash
curl -fsSL https://codeload.github.com/omaquu/pirstale/tar.gz/main | tar -xz -C /tmp && bash /tmp/pirstale-main/scripts/install-hp705-updater.sh && rm -rf /tmp/pirstale-main
```

Komento asentaa root-omisteisen `/usr/local/sbin/pirstale-update-hp705`-skriptin, `pirstale-update.service`-systemd-yksikön ja rajatun sudoers-oikeuden vain kyseisen palvelun käynnistämiseen. Tämän jälkeen HP705 päivittyy suoraan Admin-paneelin **Palvelin (HP705)** -välilehdeltä ilman SSH-yhteyttä.

## Adminin ylläpitoavain

Luo pitkä satunnainen avain valtuutetussa `pirstale`-kontin konsolissa komennolla `openssl rand -hex 32`. Jos avain on jo asetettu, käytä omassa salasanahallinnassa olevaa avainta.

Avaa `/etc/pirstale/hosted-api.env` editorilla ja aseta `PIRSTALE_ADMIN_TOKEN=` samalle riville luomasi avaimen kanssa. Tallenna avain salasanahallintaan. Käynnistä peli-API uudelleen komennolla `systemctl restart pirstale-hosted` ja syötä avain [Adminin](https://omaquu.github.io/pirstale/admin/) **Ylläpitoavain**-kenttään. Selaimen käyttö säilyttää avaimen istunnon ajan.

Korttipakat-välilehdellä pakan jäsenyyttä ja nostopainoja voi muuttaa pakka kerrallaan. Jäsenen poistaminen vastaa painoa 0. Pakan oma voittoarkun prosentti ohjaa erillistä arvontaa. Varustepakan kenttä säätää ensimmäistä varustepakkaa, jonka jälkeen tavallinen pienenevä lisäpakkasarja jatkuu. Sade ja ryhmän saalisbonukset voivat kasvattaa myönnettyä määrää.

## Twitch- ja Kick-kirjautuminen

Rekisteröi Pirstalelle yksi OAuth-sovellus kummassakin palvelussa. Aseta molempiin täsmälleen `https://omaquu.github.io/pirstale/play/`, loppuviiva mukaan lukien. Selain palaa tähän osoitteeseen tunnistautumisen jälkeen. HP705 vaihtaa valtuutuskoodin tokeniksi ja luo Pirstalen 24 tunnin istunnon.

- **Twitch.** Avaa [Twitch Developer Consolen sovellukset](https://dev.twitch.tv/console/apps) ja rekisteröi palvelinsovellus tyypillä **Confidential**. Tallenna Client ID ja Client Secret. Käytössä on profiilin perustietojen luku. [Twitchin rekisteröintiohje](https://dev.twitch.tv/docs/authentication/register-app)
- **Kick.** Avaa Kickin tiliasetusten **Developer**-välilehti ja luo sovellus. Kehittäjäasetukset edellyttävät kaksivaiheista tunnistautumista. Pirstale käyttää `user:read`-oikeutta ja PKCE:tä. [Kickin sovellusohje](https://github.com/KickEngineering/KickDevDocs/blob/main/getting-started/kick-apps-setup.md)

Syötä sovellusten arvot omistajan valtuutetussa Proxmox-konsolissa suoraan HP705:n tiedostoon `/etc/pirstale/hosted-api.env`. Pidä tiedosto `root`-omistuksessa ja oikeuksilla `0600`. Tunnisteet kuuluvat palvelimelle. GitHubin Pages-asetukseen kuuluu julkinen API-osoite.

```dotenv
PLAYER_REDIRECT_URI=https://omaquu.github.io/pirstale/play/
TWITCH_CLIENT_ID=...
TWITCH_CLIENT_SECRET=...
KICK_CLIENT_ID=...
KICK_CLIENT_SECRET=...
```

Luo ensimmäinen `PLAYER_SESSION_SECRET` kerran suoraan samaan tiedostoon. Jos avain on jo määritetty, se säilyttää nykyiset istunnot. Uusi avain mitätöi aiemmat istunnot.

```bash
# Pirstale-kontin root-konsolissa, kun muut asetukset on tallennettu
umask 077
grep -q '^PLAYER_SESSION_SECRET=' /etc/pirstale/hosted-api.env ||
  printf 'PLAYER_SESSION_SECRET=%s\n' "$(openssl rand -hex 32)" >> /etc/pirstale/hosted-api.env
chmod 0600 /etc/pirstale/hosted-api.env
systemctl restart pirstale-hosted
```

Tarkista, että molemmat palvelut palauttavat HTTP 200. HTTP 503 tarkoittaa, että palveluntarjoajan ID, secret tai istuntoavain puuttuu palveluprosessilta. Viimeistele testi kirjautumalla kummallakin napilla [pelaajasivulla](https://omaquu.github.io/pirstale/play/) ja tarkistamalla pelaajan nimi sekä oman kokoelman lataus.

```bash
for provider in twitch kick; do
  curl -sS -o /dev/null -w "$provider HTTP %{http_code}\n" \
    -H 'Origin: https://omaquu.github.io' \
    "https://pirstale-api.omaquu.com/api/auth/player?provider=$provider"
done
```

Twitch Extensionin upotettu tunnistus käyttää erillistä `TWITCH_EXT_SECRET`-asetusta. Pelaajasivun Twitch-nappi käyttää yllä olevaa OAuth-sovellusta.