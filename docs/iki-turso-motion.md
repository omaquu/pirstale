# Iki-Turson liike ja meri

Sukellus, pyyhkäisy ja vesikontaktit käyttävät samaa käärmerigiä esikatselussa ja raidissa. Pelaajien paikat tulevat `seaActorTransform`-funktiosta. Mallin mittakaava on 0,37 ja majakan keskipiste on pelimaailmassa noin (0, 0,045, −3,515). `placement.js` sitoo majakan, bossin ja varjot samaan sijaintiin.

| Liike | Kesto | Tarkistettava liikerata |
| --- | --- | --- |
| Sukellus ja paluu | 13,85 s | Käärme lähtee majakalta viistosti alas ja ylittää vedenpinnan noin 3,18 s kohdalla. Se palaa pintaan noin 5,83 s kohdalla ja kulkee pelaajien editse. Pelaajapaikkojen osumat ajoittuvat välille 6,284–7,916 s. Uusi painallus veden alle ja nousu majakan luona tapahtuvat noin 8,86 ja 10,63 s kohdalla. |
| Pääpyyhkäisy | 7,45 s | Alempi vartalo jää majakkaan. Ylävartalo kiertyy hitaasti irti, kiihtyy pelaajarivin yli ja vaimenee takaisin. Kallon kuonoakseli seuraa niskan viimeisen kokonaisen segmentin suuntaa. Alavartalon kiinnitys ja osumien rata säilyvät koko iskun ajan. Pelaajapaikkojen osumat ajoittuvat välille 2,904–4,208 s. |
| Majakan valo | 16,11 s / kierros | Majakan lämmin heijastus kiertää vedenpintaa pystyakselin ympäri. Kuoleman yhteydessä valo sammuu ennen arkun ilmestymistä. |

## Liikkeen muuttaminen

1. Muuta reittiä `src/overlay/ikiTurso/model.js`-tiedostossa. Muuta vaiheiden kestoja ja pehmennyksiä tiedostossa `cinematic.js`. Tarkista niskan kierto sivulta sekä majakan pinnan ja vartalon väli palautuksessa.
2. Näytteistä animoidun pään sijainti uudelta radalta neljän millisekunnin välein ja muunna se maailmakoordinaatteihin `ikiWorld`-funktiolla. Tarkista jokainen pelaajapaikka erikseen ja päivitä osumahetket tiedostoon `src/cards/ikiTursoCombat.mjs`, jota sekä palvelin että esikatselu lukevat.
3. Tarkista neljä vedenpinnan ylitystä. `rig.ts` hakee ylitysajat keskimääräisen vedenpinnan korkeudelta −0,10. Jos radan vaiheet siirtyvät, siirrä myös hakuikkunat. Roiske ja aallonharja lukevat saman kohdan. `SeaSplatSurface.tsx` kasvattaa rengasta GPU:lla, siirtää vedessä olevia splatteja korkeussuunnassa ja kallistaa pinnan normaalia harjalla. Yksi aalto elää 2,5 sekuntia.
4. Majakan lasiruudut ja poijujen lamput näkyvät kiinteinä pintoina. Majakan kierto ohjaa veden lämpimän heijastuksen suuntaa. Poijujen heijastukset seuraavat aallon normaalia.
5. Avaa testipöydältä **Iki-Turso · Meripöytä**. Aja **Sukellus ja paluu** sekä **Pääpyyhkäisy 180°** ja tarkista kummankin 12 osumaa. Katso hyökkäykset sekä tavallisesta raidikamerasta että matalammasta sivukulmasta. Vertaile sukelluksen roisketta ja kasvavaa renkaan muotoista aaltoa ensimmäisen vedenylityksen jälkeen.

Meripöydän omat sadepisarat ja niiden pienet renkaat näkyvät sateisen kierroksen aikana. Kuivalla pöydällä kivikon tyrskyt ja hyökkäysten synnyttämät aallot näkyvät edelleen. Vähennetyn liikkeen tilassa sade välittyy kierroksen säämerkinnästä.

## Iki-Turso.html-näkymän väri ja meri

Osoite `/overlay/?preview=1&boss=iki-turso&water=iki-html` avaa vesiefektin kokeen. Avomeri, majakan kivien roiskeet, vaahtoviirut ja sade näkyvät matalammasta kuvakulmasta. Kamera rajaa mukaan kaikki 12 korttipaikkaa. Iki-Turso.html:n 32³-palettitekstuuri, Bayer-dither ja hohde käsittelevät yhdistetyn pelikuvan. Vertailu avautuu osoitteessa `/overlay/?preview=1&boss=iki-turso`.

Dev-säätöjen **Mukautuva pikselikoko** laskee rasterin näkymän koon mukaan samalla tavalla kuin paikallinen Pelaajahahmo.html. Käsin valittu pikselikoko palauttaa käsisäädön. Kokeen **Koko näkymän dither** säätää yhdistetyn pelikuvan ditheriä.

## Lauttojen ja korttien kellunta

Vertailutiedosto on `Iki-Turso-Meripoyta.html`. Sen kaksi pääaaltoa tuottavat korkeuden, pitkittäisen kallistuksen ja sivukallistuksen erikseen kullekin kelluvalle kohteelle. Pelipöydän koon muuttuessa muunna ensin sijainti vertailupöydän koordinaatteihin. Korttipaikan kallistuskerroin on 0,64, pelaajalautan 1 ja poijun 1,22. Sukelluksen paineaalto nostaa kantta ja kallistaa sitä harjan kaltevuuden mukaan.

`SeaFloatMotion.tsx` laskee kerran ruudussa 26 muunnosmatriisia ennen piirtämistä. Indeksit 0–11 kuuluvat korttipaikoille, 12–23 pelaajalautoille ja 24–25 poijuille. Lue sama matriisi sekä kelluvan kannen shaderissa että sillä seisovan hahmon, kortin tai nimikyltin `SeaFloatGroup`-ryhmässä. Testaa lautan mukana pysyminen myös viistosta sukellusaallon kulkiessa sen alta.

Vesi ja kiinteät splatit kirjoittavat syvyyden. Sateen ja renkaiden läpikuultava kerros käyttää syvyystestiä. Automaattimuodossa veistetty kivi, lauta ja suomuharjanne käyttävät kulmikasta splattia, pehmeä kudos, vesi ja vaahto pyöreää. Tarkista dev-valikon pakotettu pyöreä ja kulmikas muoto myös pelipöydän omalla shaderilla.

Kortti ja tilarivit kelluvat yhtenä ryhmänä. Korkeus lasketaan kortin ja tilarivien alta 55 tukipisteestä. Liike pyöristyy, kun korkein tukipiste vaihtuu tai viereisen kortin noustessa sen tilarivin luettavuus vaatii lisää tilaa. Lautan ja kortin vaste alkaa loivasti aallon lähestyessä ja jatkuu harjan mentyä ohi. Testaa kaikki 12 paikkaa, korkeat sukellusaallot ja kortin kääntö.

Paluusukelluksessa pidä pelaajalinjan kosketuspisteet ja yhteiset osuma-ajat ennallaan. Jatka viimeisestä pelaajasta kahden viimeisen paikan suuntaista tangenttia ennen pinnan alitusta. Serpentiinin umpinainen sisäpinta ja suomut käyttävät samoja 97 selkärangan niveltä ja samaa bossin värisyvyyskerrosta.
