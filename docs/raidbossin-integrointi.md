# Uuden raidibossin tuominen Pirstaleeseen

Käytä tätä ohjetta, kun bossin malli ja hyökkäyksiä on jo tehty erillisessä esikatselussa. Ensimmäinen toimitus on pelin oma testiraidi, jossa bossi näkyy oikeiden pelikorttien ja hahmojen kanssa ja sen hyökkäykset muuttavat raidin tilaa.

## 1. Ota lähdemalli ja hyökkäykset talteen

- Käytä uusinta `main`-haaraa. Lue [AGENTS.md](../AGENTS.md), [bossit ja korttiareenat](areenat-ja-bossit.md) ja [Gaussian-kohtauksen resepti](splat-kohtauksen-resepti.md).
- Pyydä tai etsi erillisen esikatselun HTML tai lähdekoodi, sen käyttämät mallidata ja tekstuurit sekä hyökkäysten animaatiot. Avaa se ja kirjaa lähtötilanne edestä ja sivulta. Kirjaa bossin nimi ja pysyvä tunnus, esimerkiksi `uusi-bossi`.
- Mittaa hyökkäyksille ennakoinnin alku, osumakohta ja palautumisen loppu millisekunteina. Merkitse jokaisesta lähtönivel tai -piste, kohdistustapa, osuma-alue tai kohdemäärä ja mahdollinen tilavaikutus. Käytä olemassa olevia animaatioita ja säilytä niiden tunnistettavat liikkeet.
- Siirrä mallin ja areenan tarvitsemat resurssit projektiin suhteellisilla poluilla. Säilytä alkuperäisen Gaussian-mallin mittasuhteet, luut, splattien muodot ja materiaalit. Jos lähde on itsenäinen HTML, käytä sitä visuaalisena vertailuna ja siirrä sen mallin, animaatioiden ja efektien tarvitsemat osat pelin yhteiseen näkymään. [Minotauruksen koepöytä](../src/overlay/minotaur/MinotaurRaidPreview.tsx) näyttää, miten erilliseen malliin liitetään pelin kortit ja hahmot.

## 2. Sovita areena kortteihin ja hahmoihin

Laita bossi pöydän takaosaan. Pelaajien kortit ovat kameran puoleisella ulkokaarella. Kunkin kortin hahmo seisoo samalla sektorilla sisäkaarella, kortin ja bossin välissä, kasvot bossiin päin. Rakenna lattia, laiturit ja rekvisiitta näiden tilojen ympärille. Esimerkkitoteutuksena on [Varjolukin luola](../src/overlay/scenes/SpiderCavern.tsx).

| Tarve | Pirstaleen valmis ratkaisu |
| --- | --- |
| Pelaajan fyysinen paikka 12 paikan kaarella | `slotIndexFor(index, count)` tiedostossa [formation.ts](../src/overlay/formation.ts). Indeksi alkaa nollasta. Osallistujajärjestys otetaan `round.slots`-listasta. Alle 12 pelaajan ryhmä keskitetään kaarelle. |
| Korttisyvennys tai pelipaikan pinta | `tableSlotTransform(slotIndex)` antaa kiinteän paikan, käännön ja mittakaavan. Käytä niitä myös areenan korttisyvennysten sommitteluun. |
| Pelaajan oikea pelikortti ja sen HP, nimi ja tilavaikutukset | `cardTransform(index, count)` sekä [RaidCardLayer](../src/overlay/RaidCardLayer.tsx) ja [HologramCard](../src/overlay/HologramCard.tsx) kuten [RaidScene](../src/overlay/RaidScene.tsx)-näkymässä. |
| Pelaajan 3D-hahmo, ase ja katseen suunta | `actorTransform(index, count)` antaa sijainnin, suunnan ja mittakaavan. Käytä RaidScenen valmista hahmopolkua, jotta jokaisella kortilla näkyvät sen omat varusteet ja pelitila. |
| Pelaajaiskujen kohde bossissa ja bossin hyökkäyksen lähtö | Kytke bossin osumakeskus ja suun, käden tai aseen ankkurit pelin maailmakoordinaatteihin. Liikkuvan lähtöpisteen tulee seurata mallin animoitua niveltä. Käytä `bossTargetPos`-tyyppisiä ankkureita kiinteille viitepisteille. |

Tarkista [RaidScenen](../src/overlay/RaidScene.tsx) tapa muodostaa kortti, hahmo ja efektikohde samasta osallistujasta. Kun haet kohdetta tapahtuman `targetId`:llä, etsi se kierroksen alkuperäisestä `round.slots`-listasta. Säilytä paikat kierroksen ajan myös hahmon kaatuessa. Jos areenan pinta liikkuu tai kaari muuttuu, syötä sama areenamuunnos korteille, hahmoille, varjoille ja osumakohteille. [Myrskymeri](../src/overlay/MyrskymeriArena.tsx) on esimerkki liikkuvista pelaajapaikoista.

Pidä näkyvä ympäristö, bossi ja pelaajat omissa [ArenaArtLayer](../src/overlay/ArenaArtLayer.tsx)-ryhmissään (`table`, `boss`, `actors`). Käytä olemassa olevaa korttikerrosta, jotta areenan dither tai muut pixel art -säädöt eivät heikennä korttitekstin luettavuutta. Liitä varjogeometria samaan poseeraukseen bossin kanssa. Katso maaston, valojen ja kameran sovitus [Gaussian-raidikartan ohjeesta](gaussian-raidikartan-opas.md).

## 3. Kytke hyökkäykset taistelumoottoriin

| Tiedosto | Tehtävä |
| --- | --- |
| [src/cards/raidBosses.mjs](../src/cards/raidBosses.mjs) | Lisää pysyvä tunnus, nimi, elementti, viiden pelaajan vertailu-HP, heikkoudet, vastukset ja loot-kertoimet `raidBosses`-luetteloon. Uusi bossi siirtyy `officialRaidBosses`-kiertoon hyväksynnän jälkeen. |
| [src/cards/card.ts](../src/cards/card.ts) | Lisää tunnus `BossKind`-tyyppiin. Kuvaa tarvittavat tapahtumat `BattleEvent`-tyypissä. Käytä pysyviä hyökkäystunnuksia ja osallistujien ID:itä. |
| [server/workshop-core.mjs](../server/workshop-core.mjs) | Kytke hyökkäysvuorot `resolveBattle`-funktioon. Käytä pelin kohdevalintaa, tankausta, väistöä ja suojia niissä hyökkäyksissä, joissa ne kuuluvat sääntöihin. Peli päättää kohteet, vahingon, debuffit ja tuloksen taistelun aikajanalla. |
| [src/main.tsx](../src/main.tsx) ja [RaidScene.tsx](../src/overlay/RaidScene.tsx) | Toista sama aikajana overlaylle. Vie kohde-ID:t mallille ja efekteille. Päivitä HP, suojat, tilavaikutukset ja osumatekstit osumatapahtumasta. |

Ota ajoituksesta mallia [Iki-Turson hyökkäystaulukosta](../src/cards/ikiTursoCombat.mjs). Yksi tapahtuma aloittaa liikkeen. Yksi osumatapahtuma kohdetta kohti kertoo kontaktin ajan ja tuloksen. Laske visuaalisen liikkeen ikä kierroksen aloitusajasta ja tapahtuman `atMs`-arvosta kuten overlayn nykyisessä toistossa. Tällä tavalla selain pystyy palaamaan oikeaan kohtaan kesken kierroksen. Laajassa pyyhkäisyssä osuma-ajat voivat erota reunapaikkojen välillä. Tarkista puolestaan [Varjolukin taistelutestistä](../server/spider-raid.test.mjs), miten tilavaikutus, kohdevalinta ja täysi kierros tarkistetaan.

Kiinnitä tarkoituksellinen kohdistus animaatioon. Esimerkiksi suusta lähtevän säteen alkupiste seuraa suuta, sen päätepiste seuraa valitun hahmon osumakohtaa ja vahinko kirjautuu kontaktin hetkellä. Käytä aikajanaa myös saapumiseen, kuolemaan ja palkintoarkkuun. Voitossa kansi aukeaa ennen pakkojen ja kolikoiden lentoa. Toista uudelleen avatussa overlayssa sama arkun vaihe kierroksen tallennetusta tilasta.

## 4. Tee oma testipöytä

1. Lisää [src/main.tsx](../src/main.tsx)-tiedostossa `preview=1`-ehdon alle bossin oma valinta, esimerkiksi `/pirstale/overlay/?preview=1&boss=uusi-bossi`. Reitti otetaan käyttöön integraatiossa. Lisää uusi areenan ja bossin renderöinti pelin yhteiseen overlayhin. Lataa raskas malli tai areena vasta, kun sitä tarvitaan.
2. Anna jokaiselle hyökkäykselle oma testipainike. Lisää myös **Testiraidi (12 pelaajaa)**. Käytä [createPracticeRaid](../src/cards/practice.ts)-toimintoa, joka käyttää samaa moottoria selaimen muistissa ja hyväksyy esikatselubossit.
3. Tarkista 1, 5 ja 12 pelaajan asettelu. Pöydän keskellä ja molemmissa reunoissa kortti, hahmo ja osumakohde vastaavat toisiaan. Iskut osuvat oikeaan aikaan ja korttien nimet, HP ja tilavaikutukset pysyvät luettavina.
4. Aja kokonainen voitto ja tappio. Tarkista saapuminen, kaatunut hahmo, lootin jako, raportti sekä näkymän palautuminen, kun overlay avataan kesken raidin ja uudelleen arkun kohdalla. Varmista, että uusi testi toimii omalla tilallaan ja että Iki-Turson ja Varjolukin kierrokset toimivat edelleen.
5. Testaa OBS:n 1920 × 1080 -rajauksella ja kapeassa ikkunassa. Tarkista läpinäkyvä tausta ja Dev-paneelin pöytä- ja hahmosäädöt. Mittaa ruutuaika tyhjällä pöydällä ja 12 pelaajan raskaimmassa iskussa samalla laitteella ja resoluutiolla.

## 5. Anna tarkistettava toimitus

Aja repon juuressa yhteisen API:n tyyppitarkistus, palvelintestit ja Pagesin pohjapolulla rakennettava koonti. Paikallinen `npm run dev` käyttää porttia 5173 ja reittiä `/overlay/` ilman `/pirstale/`-alkua.

```powershell
npm run build:worker
node --test server/*.test.mjs
$env:VITE_BASE = "/pirstale/"
npm run build
node scripts/prepare-pages.mjs
Remove-Item Env:VITE_BASE
```

Anna tarkastettavaksi toimiva esikatselulinkki, kuva täyden pöydän asettelusta ja lyhyt lista iskuista, kontakteista ja vaikutuksista. Kirjaa testitulokset ja pyydä toista tarkastajaa ajamaan integroitu testiraidi. Hyväksynnän jälkeen lisää bossi `officialRaidBosses`-luetteloon, tarkista tallennetun Admin-kierron asetukset ja julkaise yhteensopivat versiot GitHub Pagesiin ja HP705:n peli-API:in. [Palvelimen julkaisuohje](pirstale-palvelin.md)

## Kopioi tämä tehtävä toiselle agentille

> Tuo uusi raidibossi Pirstaleen peliin. Lähde ja nykyinen esikatselu löytyvät täältä **[liitä repo, tiedostopolku tai linkki]**. Bossin nimi ja tunnus ovat **[täytä]**. Käytä valmiita hyökkäysanimaatioita ja lue tämän ohjeen kohdat 1–5. Tee ensin oma testipöytä. Käytä pelin 12 pelaajapaikkaa, oikeita kortteja, hahmoja ja varusteita. Kytke hyökkäysten kohteet, osumat ja tilavaikutukset samaan taistelun aikajanaan kuin animaatiot. Testaa 1, 5 ja 12 pelaajaa, voitto, tappio, arkku ja OBS. Palauta esikatselulinkki ja testitulokset hyväksyttäväksi ennen virallista bossikiertoa.
