# Iki-Turson liike ja meri

Sukellus, pyyhkäisy ja vesikontaktit käyttävät samaa käärmerigiä esikatselussa ja raidissa. Pelaajien paikat tulevat `seaActorTransform`-funktiosta. Mallin mittakaava on 0,37 ja majakan keskipiste on pelimaailmassa (0, 0,045, −3,20).

| Liike | Kesto | Tarkistettava liikerata |
| --- | --- | --- |
| Sukellus ja paluu | 13,85 s | Käärme lähtee majakalta viistosti alas ja ylittää vedenpinnan noin 3,18 s kohdalla. Se palaa pintaan noin 5,83 s kohdalla ja kulkee pelaajien editse. Pelaajapaikkojen osumat ajoittuvat välille 6,284–7,916 s. Uusi painallus veden alle ja nousu majakan luona tapahtuvat noin 8,30 ja 10,63 s kohdalla. |
| Pääpyyhkäisy | 7,45 s | Alempi vartalo jää majakkaan. Ylävartalo kiertyy hitaasti irti, kiihtyy pelaajarivin yli ja vaimenee takaisin. Pää seuraa niskaa lyönnin aikana. Pelaajapaikkojen osumat ajoittuvat välille 2,904–4,208 s. |
| Majakan valo | 12 s / kierros | Majakka pyörittää ilmassa olevaa keilaa pystyakselin ympäri. Veden heijastus saa saman suuntakulman. Kuoleman yhteydessä valo sammuu ennen arkun ilmestymistä. |

## Liikkeen muuttaminen

1. Muuta reittiä `src/overlay/ikiTurso/model.js`-tiedostossa. Muuta vaiheiden kestoja ja pehmennyksiä tiedostossa `cinematic.js`. Tarkista niskan kierto sivulta sekä majakan pinnan ja vartalon väli palautuksessa.
2. Näytteistä animoidun pään sijainti uudelta radalta neljän millisekunnin välein ja muunna se maailmakoordinaatteihin `ikiWorld`-funktiolla. Tarkista jokainen pelaajapaikka erikseen ja päivitä osumahetket tiedostoon `src/cards/ikiTursoCombat.mjs`, jota sekä palvelin että esikatselu lukevat.
3. Tarkista neljä vedenpinnan ylitystä. `rig.ts` hakee ylitysajat keskimääräisen vedenpinnan korkeudelta −0,10. Jos radan vaiheet siirtyvät, siirrä myös hakuikkunat. Roiske ja aallonharja lukevat saman kohdan. `SeaSplatSurface.tsx` kasvattaa rengasta GPU:lla, siirtää vedessä olevia splatteja korkeussuunnassa ja kallistaa pinnan normaalia harjalla. Yksi aalto elää 2,5 sekuntia.
4. Muuta keilan lähtökohtaa alkuperäisessä mallissa. Vaakasuunta tulee `beaconBearing`-funktiosta sekä `IkiReferenceEffects.tsx`-keinovalolle että `SeaSplatSurface.tsx`-heijastukselle. Tarkista keilan ilmassa pysyminen neljällä eri suunnalla, myös kun keila osoittaa kohti kameraa.
5. Avaa testipöydältä **Iki-Turso · Meripöytä**. Aja **Sukellus ja paluu** sekä **Pääpyyhkäisy 180°** ja tarkista kummankin 12 osumaa. Katso hyökkäykset sekä tavallisesta raidikamerasta että matalammasta sivukulmasta. Vertaile sukelluksen roisketta ja kasvavaa renkaan muotoista aaltoa ensimmäisen vedenylityksen jälkeen.

Meripöydän omat sadepisarat ja niiden pienet renkaat näkyvät sateisen kierroksen aikana. Kuivalla pöydällä kivikon tyrskyt ja hyökkäysten synnyttämät aallot näkyvät edelleen. Vähennetyn liikkeen tilassa sade välittyy kierroksen säämerkinnästä.
