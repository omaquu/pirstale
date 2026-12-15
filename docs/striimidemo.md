# Pirstale-striimidemo: selainkirjautuminen ja OBS

**15.12.2026: älä vielä lupaa katsojille Twitch- tai Kick-kirjautumista.** Julkiset Pages-reitit, kirjautumiskoodi ja CORS-esipyynnöt läpäisivät tarkistuksen, mutta molempien tarjoajien asetuspyyntö palautti HTTP 503. Kyseessä on havainto julkaistusta versiosta, ei tämän haaran paikallisesta koonnista. Uusi tarkistus ennen lähetystä. Kunnes kirjautuminen ja sisältörajaukset on varmistettu, käytä yksityistä harjoitusta ilman yleisön kirjautumista.

## Näytös heti tai katsojaraidi julkaisun jälkeen

1. Käynnistä paikallisesti `npm run dev`. Avaa [striimidemon ohjain](http://127.0.0.1:5173/demo/), valitse **Usvavalan näytös** ja kopioi osoite OBS:n selainlähteeseen (1920 × 1080). Avaa lähde ennen tallennusta, jotta WebGL ja resurssit ehtivät latautua. Näytös vaihtaa Minotauruksen ja Kalman välillä omassa muistissaan. 12 sankaria ovat botteja. Tämä ei käytä kirjautumisia eikä oikean pöydän saalista.
2. Seittiholvi, Sarvilehto ja Auringonhauta ovat omia toistuvia esittelylähteitä. Ne lukevat pöydän julkiset hahmot kerran tai käyttävät vararyhmää. Arkku jakaa 0,20 testikolikkoa koko ryhmälle. Nämä retket eivät ole katsojajonoja.
3. **Katsojaraidi:** määritä GitHubin Actions-muuttujat `PIRSTALE_STREAM_DEMO=1` ja `PIRSTALE_HOSTED_API_BASE=https://pirstale-api.omaquu.com` ennen tämän version Pages-julkaisua. Julkaise saman version API HP705:lle [palvelinohjeella](pirstale-palvelin.md). Rajoitettu selainversio korvaa saman sivuston tavallisen pelaajanäkymän; poista demomuuttuja ja rakenna uudestaan palataksesi tavalliseen versioon. Rajaus on koontiasetus eikä häviä OAuth-paluussa. Selaimessa ovat Taistelu, Varasto ja Peliwiki sekä Korttipajan linkki, ei erillistä tuotantotietokannan kopiota eikä palvelintason käyttörajoitusta.
4. Koontikoe Git Bashissa: `VITE_API_BASE=https://pirstale-api.omaquu.com npm run build:demo`. Vasta julkaisun jälkeen avaa `https://omaquu.github.io/pirstale/demo/`, kopioi **Katsojaraidi** OBS:ään ja tarkista `npm run check:demo`. Tarkista manuaalisesti, että julkaistu sivu on rajattu versio ja molempien tilien kirjautuminen toimii. Katsojille jaetaan vain `https://omaquu.github.io/pirstale/play/`. Älä jaa ylläpitoa, paikallista osoitetta tai esikatselua. Tarkista sallitut bossit ja sulje pois Onnenpotti sekä muut lähetykseen sopimattomat kierrokset ennen testiä.

## 1. Tarkista julkinen versio ilman tunnuksia

Aja repon juuressa Node 24:llä. Ensimmäinen komento käyttää verkkoa, toinen ajaa paikalliset testit.

```sh
node scripts/check-stream-demo.mjs
node --test server/stream-demo.test.mjs
```

[Esitarkistus](../scripts/check-stream-demo.mjs) käyttää vain kiinteitä julkisia osoitteita. Se ei lue salaisuuksia, seuraa uudelleenohjauksia, suorita sivun JavaScriptiä eikä lähetä evästeitä, kirjautumiskoodeja tai muutospyyntöjä. Paluuarvo **0** = julkiset tarkistukset läpi, **1** = vähintään yksi puute tai verkkovirhe.

- **Pages:** `/play/`, `/overlay/?obs=1` ja `/admin/` palauttavat saman sovellusversion. Tarkistus etsii julkaistuista JS-tiedostoista API-osoitteen, pelaajan kirjautumisreitin ja painikkeiden tekstit. Jos koonti pilkkoo tiedostot uudella tavalla, tarkista selaimessa ja päivitä tunnistus. Tämä ei todista, mitä käyttäjä näkee.
- **OAuth:** `GET https://pirstale-api.omaquu.com/api/auth/player?provider=twitch` ja vastaava `?provider=kick`, otsake `Origin: https://omaquu.github.io`. Odota HTTP 200, oikeaa CORS-alkuperää, `no-store` ja vain kenttiä `id`, `authorize`, `scope`, `redirect`. Tarkistus ei tulosta tunnisteita tai vastaussisältöä.
- **CORS:** `OPTIONS` tarkistaa molempien kirjautumisreittien JSON-POSTin ja `/api/workshop/table`-reitin `Authorization`-otsakkeellisen GETin sallimisen. Varsinaista POSTia tai pöydän GETiä ei tehdä: myös `?snapshot=1` voi [päivittää erääntyneen kierroksen](../server/workshop-core.mjs). Pöydän toimivuus, palveluntarjoajan konsoliasetukset, koodinvaihto ja OBS-kuva jäävät käsin varmistettaviksi.

**503** tarkoittaa [kirjautumiskäsittelijässä](../worker/player-auth.ts), että tarjoajan tunniste, salaisuus tai yhteinen istuntoavain puuttuu palveluprosessilta. Julkisesta vastauksesta ei voi päätellä, mikä niistä puuttuu, tai sulkea pois välityspalvelimen häiriötä. **403/CORS:** tarkista sallittu alkuperä ja paluuosoite. **200 mutta väärä osoite tai oikeus:** älä jatka kirjautumiseen. **Verkkovirhe:** tarkista Pages, HTTPS-tunneli ja palvelu [palvelinohjeesta](pirstale-palvelin.md); älä kierrä TLS-tarkistusta.

## 2. Sovellukset ja palvelimen asetukset – vain omistajalle

Rekisteröi **molemmille** täsmälleen `https://omaquu.github.io/pirstale/play/` loppuviivoineen. Ei API-osoitetta, OBS-linkkiä, kyselyä, `#`-osaa tai paikallista porttia. Paluu käsitellään pelaajasivulla samassa välilehdessä, ei erillisessä palvelimen callback-reitissä.

| Palvelu | Rekisteröinti | Pirstalen pyyntö |
| --- | --- | --- |
| Twitch | [Developer Console → Applications](https://dev.twitch.tv/console/apps) → Register Your Application. Vahvistettu sähköposti, 2FA, yksilöllinen nimi, soveltuva kategoria, OAuth Redirect URLs → Add. Client Type **Confidential**, ei Public eikä Extension. Manage → Client ID ja Client Secret.[1][2] | Authorization Code + PKCE S256, `https://id.twitch.tv/oauth2/authorize`, `scope=` (tyhjä). Helix `GET /helix/users` hakee tunnisteen ja näyttönimen käyttäjätokenilla. Ei `user:read:email`-oikeutta.[2][3] |
| Kick | 2FA → [Account Settings → Developer](https://kick.com/settings/developer) → luo OAuth-sovellus paluuosoitteella. Käytä Client ID:tä ja Client Secretiä sekä **User Access Token** -virtaa, ei pelkkää Client Credentials -sovellustokenia.[4][5] | Authorization Code + PKCE S256, `https://id.kick.com/oauth/authorize`, vain `user:read`, `GET /public/v1/users`. Ei chatia eikä webhookia.[5][6][7] |

[Pages-työnkulussa](../.github/workflows/pages.yml) repon `omaquu/pirstale` julkinen muuttuja `PIRSTALE_HOSTED_API_BASE` on `https://pirstale-api.omaquu.com`. Se päätyy koontiin nimellä `VITE_API_BASE`; `VITE_BASE` on `/pirstale/`. Älä tyhjennä API-muuttujaa vararatkaisuksi: työnkulku voi valita vanhan Cloudflare-polun. Ei salaisuuksia `VITE_*`-muuttujiin, GitHub Pagesiin tai URL-osoitteisiin.

HP705:n `pirstale`-kontin `/etc/pirstale/hosted-api.env` (root, `0600`), vain valtuutetussa konsolissa [palvelinohjeen mukaan](pirstale-palvelin.md#twitch--ja-kick-kirjautuminen):

- `PLAYER_REDIRECT_URI` = yllä oleva tarkka paluuosoite. `PIRSTALE_ALLOWED_ORIGINS`-listassa `https://omaquu.github.io` **ilman polkua ja loppuviivaa**.
- `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET`, `KICK_CLIENT_ID`, `KICK_CLIENT_SECRET` omista sovelluksista. Älä luo Twitch-salaisuutta uudelleen varmuuden vuoksi: uusi mitätöi vanhan.[1]
- `PLAYER_SESSION_SECRET` on oma pysyvä satunnaisavain. Generoi vain jos puuttuu. `PIRSTALE_ADMIN_TOKEN` on erillinen ylläpitoavain. `TWITCH_EXT_SECRET` ei kuulu verkkokirjautumiseen; älä muuta laajennusta.
- Varmista ennen käyttöönottoa `player_bans`-taulu (migraatio `0005_player_bans.sql`), koska [onnistunut tunnistus tarkistaa estot](../worker/workshop-api.ts). Vain hyväksytyn asetusmuutoksen jälkeen käynnistä `pirstale-hosted` uudelleen huoltoikkunassa, varmista palvelu ja `pirstale-tunnel`, aja esikoe uudelleen. Älä tulosta ympäristötiedostoa tai jaa lokeja tunnisteineen.

## 3. Kenelle linkki, mitä OBS näyttää?

| Käyttö | Osoite ja raja |
| --- | --- |
| Pelaajan kirjautumistesti | [Pelaajasivu](https://omaquu.github.io/pirstale/play/). Tavallinen sivu ei ole rajattu raididemo. Tarkista ennen jakamista alla olevat sisältöehdot. |
| OBS | [Selainlähde](https://omaquu.github.io/pirstale/overlay/?obs=1), 1920 × 1080 tai lähetyksen koko. Ei kirjautumista, hallinta-avainta, `preview`- tai `api`-parametria. Älä kaappaa koko työpöytää. |
| Harjoitus | `npm run dev`, sitten [paikallinen testipöytä](http://127.0.0.1:5173/overlay/?preview=1). Älä käytä julkisen adminin demotoimintoja harjoitteluun. |
| Ohjaaja | [Admin](https://omaquu.github.io/pirstale/admin/) omassa, lähetyksen ulkopuolisessa selainprofiilissa. Tarkista ensin API-isäntä ja syötä avain vain **Ylläpitoavain**-kenttään. Sulje istunto lopuksi. `?studio=1` on paikallinen kokeilu. |

Käytä puhdasta selainistuntoa ja itse tarkistettua osoitetta: [API-ohitus](../src/cards/practice.ts) voi säilyä välilehdessä. OAuth-kirjautuminen antaa pelaajaoikeudet, ei ylläpitoa. [Kirjautumisvalikko](../src/player/AccountMenu.tsx) tarkistaa `state`-arvon, poistaa paluuparametrit ja lähettää koodin sekä PKCE-todisteen HP705:lle. Pirstalen oma allekirjoitettu istunto säilyy `sessionStorage`-muistissa enintään 24 tuntia. Vieras, Twitch ja Kick ovat erillisiä profiileja; samakaan nimi ei yhdistä kokoelmia.

**Yksi yhteinen pöytä.** Molempien palvelujen pelaajat käyttävät samaa API:a, [12 paikkaa ja jonoa](raid-saannot.md). Eri OBS-lähteet tai kanavat eivät luo erillisiä huoneita. Pelaaja osallistuu selaimessa. Kirjautuminen ei lue tai kirjoita Twitch- tai Kick-chattia, tunnista kanavan katsojia eikä toteuta `!join`-komentoa. Chat-integraatio olisi erillinen toteutus omine oikeuksineen.[6][8]

## 4. Ennen julkista kutsua

- **Tietosuoja:** kerro ennen osallistumista, että nimi voi näkyä yhteisellä pöydällä ja tallenteessa. Tarkista [seloste](../public/privacy.html) ennen julkaisua, erityisesti ylläpitäjän yhteystapa, säilytysajat ja poistopyynnöt.
- **Rinnakkaislähetys:** pidä Twitch-kokemus ja vuorovaikutus vähintään samanveroisina. Älä ohjaa Twitchistä rinnakkaiseen Kick-lähetykseen äläkä yhdistä muiden alustojen toimintaa, esimerkiksi yhteischattia, Twitch-kuvaan.[9] Pirstalen yhteinen pelitila ei ole chat, mutta tämä ei ole hyväksyntä yhdistetylle osallistujanäkymälle. Jos tulkinta jää epäselväksi, käytä yhtä lähetysalustaa kerrallaan. Kick Partner Programissa kytke KPP ensin päälle ja Multistreaming päälle heti Twitch-rinnakkaislähetyksen alkaessa, tarkista kategoriavaihdon jälkeen ja poista käytöstä sen päättyessä. KPP-korvaus pienenee; Clipping Program ei salli tätä rinnakkaislähetystä.[10]
- **Twitch ja panokset:** näytä vain raidi. Älä esittele tai markkinoi rulettia, pelikoneita tai tuplausta. Älä sido osallistumista tai palkintoja rahaan, tilauksiin, lahjoituksiin, vaihdettaviin esineisiin, Bitseihin tai kanavapisteisiin. Twitch kieltää tiettyjen pelisivustojen näyttämisen ja linkittämisen sekä rajaa viittauksia; tarkista myös Gambling-sisältömerkinnän tarve. Merkintä ei tee kielletystä sisällöstä sallittua.[11][12]
- **Bits ja pisteet:** Bits-panokset ja uhkapeliksi muodostuvat kanavapistelunastukset ovat erikseen kiellettyjä.[13][14] Extensionin kohdan 6.2.6 panostussääntö koskee laajennuksen Bits-käyttöä; siitä ei voi päätellä erillisen verkkopelin hyväksyntää.[15]
- **Rajauksen koe:** tarkista katsojan linkki uudessa välilehdessä, suora pelisalin syvälinkki, päivitys, takaisin-nappi ja paluu molemmista kirjautumisista. Jos rajaus katoaa, älä jaa linkkiä. Valikon piilotus ei estä palvelintoimintoja. Jos vaaditaan ehdoton panostuskielto, käytä myös palvelimella rajattua erillistä ympäristöä tai pelkkää harjoitusta.

## 5. Savukoe ja keskeytys

Seuraavat käsikokeet eivät kuulu CLI:hin. Tee ne vain luvalla, ilman lähetystä. Käytä pelitoimiin erillistä testiympäristöä tai erikseen hyväksyttyä kierrosta; kirjautuminenkin voi johtaa profiilin luontiin.

1. Aja esikoe. Jos yksikin rivi on **EI**, selvitä syy. Älä esittele vierastilaa onnistuneena tunnistuksena.
2. Avaa pelaajasivu puhtaassa selaimessa. Peru ensin valtuutus: ei uutta istuntoa, virheilmoitus, osoiteriville ei jää koodia. Kokeile sitten kumpikin tarjoaja omassa selainprofiilissaan. Varmista paluu saman välilehden `/pirstale/play/`-sivulle, oikea nimi ja oma kokoelma myös päivityksen jälkeen. Kirjaudu ulos ja takaisin: sama kokoelma, ei ylläpitoa. Älä tallenna paluuosoitteen kyselyä tai verkkoliikenteen sisältöä.
3. Tarkista OBS:n paikallisella tallenteella läpinäkyvyys, rajaus, nimien luettavuus ja ettei hallintaa tai kehityspaneelia näy. Vertaa aktiivisen kierroksen **nykyistä** bossia, paikkoja ja vaihetta pelaajalla, OBS:ssa ja ohjaajalla. Varmista uudelleenliittyminen selainlähteen päivityksen jälkeen. Tyhjä lepokuva ei riitä testiksi.
4. Jos lähde, sisältörajaus tai tunnistus pettää, vaihda heti varakohtaukseen, piilota selainlähde ja lopeta kutsujen jako. Älä nollaa pöytää, poista profiileja tai vaihda istuntoavainta vianhakuun. Omistaja palauttaa tarvittaessa edellisen hyväksytyn Pages-koonnin ja/tai yhteensopivan palveluversion sekä asetukset [palvelinohjeen](pirstale-palvelin.md) mukaisesti. Säilytä tuotanto-SQLite erillään; älä palauta vanhaa tietokantaa koodin mukana. Jos avain paljastui, mitätöi ja korvaa kyseinen avain – älä palauta sitä. Uusi esikoe ja savukoe ennen jatkoa.

## Sources

[1] https://dev.twitch.tv/docs/authentication/register-app
[2] https://dev.twitch.tv/docs/authentication/getting-tokens-oauth
[3] https://dev.twitch.tv/docs/api/reference/users
[4] https://raw.githubusercontent.com/KickEngineering/KickDevDocs/main/getting-started/kick-apps-setup.md
[5] https://raw.githubusercontent.com/KickEngineering/KickDevDocs/main/getting-started/generating-tokens-oauth2-flow.md
[6] https://raw.githubusercontent.com/KickEngineering/KickDevDocs/main/scopes/scopes.md
[7] https://raw.githubusercontent.com/KickEngineering/KickDevDocs/main/apis/users.md
[8] https://dev.twitch.tv/docs/chat
[9] https://www.twitch.tv/p/en/legal/terms-of-service
[10] https://help.kick.com/en/articles/11091744-multistreaming-and-the-kick-partner-program
[11] https://safety.twitch.tv/s/article/Community-Guidelines?language=en_US
[12] https://safety.twitch.tv/s/article/Content-Classification-Guidelines?language=en_US
[13] https://www.twitch.tv/p/en/legal/bits-acceptable-use
[14] https://www.twitch.tv/p/en/legal/channel-points-acceptable-use-policy
[15] https://dev.twitch.tv/docs/extensions/guidelines-and-policies
