# Dungeon Raid · Seittiholvi

**Erillinen paikallinen kokeilu.** Tavoite: pystyykö katsoja erottamaan pienestä lähetyskuvasta, milloin ryhmä poikkeaa hakemaan aarretta ja milloin se vaarantaa pääsyn Varjolukin pesään? Vertaa kahta reittivalintaa samalla siemenellä. Jos eroa ei huomaa ilman selostusta, muuta ensin haaran merkintää ja vasta sitten tasapainoa.

Kuvan lähtökohta on [Varjolukin luolan](splat-kohtauksen-resepti.md) terävä kivi ja taakse jäävät pilarit. Lattia on 2,5D-piirto, jonka päälle [retkikunta](../src/dungeon/PartyLayer.tsx) piirretään korttipajan ja raidin [PlayerGaussian-malleilla](../src/overlay/PlayerGaussian.tsx). Yksi lattialaatta on 104 × 54 kuvapistettä viistosta. Kamera sovittaa mallien jalat, varjot ja HP-palkit samoihin pisteisiin. Hahmot tarvitsevat WebGL 2:n.

## Kokeile paikallisesti

Aja `npm run dev` repon juuressa tai käytä jo käynnissä olevaa Viteä.

- [Esikatselu](http://127.0.0.1:5173/overlay/?preview=1&mode=dungeon) näyttää sankarien HP:t, syvyyden pääreitillä ja retken löydöt. **Reitti** aloittaa saman kartan alusta uudella suunnitelmalla. **Tauko**, **Alusta**, **Seuraava tapahtuma**, aikajana ja nopeudet 1×/2×/4× muuttavat toistoa, eivät tulosta. **Uusi retki** kasvattaa siementä yhdellä. Voiton tai tappion jälkeen seuraava retki alkaa automaattisesti viiden pelisekunnin kuluttua.
- [OBS](http://127.0.0.1:5173/overlay/?obs=1&mode=dungeon) näyttää vain lähialueen, HP-palkit ja tilannerivin. Selainlähteeksi käy 590 × 354 tai koko 1920 × 1080, jolloin kuva asettuu vasempaan alakulmaan. `obs=1` piilottaa säätimet myös silloin, kun molemmat liput ovat mukana.
- [Siemen 359](http://127.0.0.1:5173/overlay/?preview=1&mode=dungeon&seed=359): suorinta tietä ryhmä voittaa, yhden arkun reitillä se häviää pesässä, kaikkia arkkuja tavoitellessa jo ennen pesää. Oletussiemenellä **55** yhden arkun reitti tuottaa 15 koekultaa ja voiton. `seed` hyväksyy 1–9 numeroa.

Kumpikin selain pyörittää omaa kelloaan. Kyseessä **ei ole yhteinen palvelinraidi**. Koe ei luo osallistumisia, käsittele profiileja, kuluta kortteja tai siirrä kultaa, esineitä tai pakkoja varastoon. Löydöt nollautuvat retken vaihtuessa.

### Retkikunnan ulkoasu ja toisto

Sivu hakee kerran oman palvelimensa julkisen pöydän (`GET /api/workshop/table?snapshot=1`, ilman evästeitä). [Mallivalinta](../src/dungeon/partyModels.mjs) käyttää järjestyksessä kolmea ensimmäistä kelvollista `round.slots[].draft`-korttia. Jos paikkoja ei ole, julkaistu `draft` kelpaa ensimmäiselle paikalle. Tyhjä oletus-Nyx ei ole julkaistu asu. Yhteysvirheen tai puuttuvien paikkojen varalta mukana on kolme eri [Perusasu](perusasu.md)-esimerkkiä: Vesperillä kilpi, Nyxillä sauva ja Astralla jousi. Julkinen kortti vaihtaa sankarin nimen, muotokuvan, vartalon, kasvot, hiukset ja varusteet, ei pelaajan nimeä tai retken laskentaa. Tiedot pysyvät samoina sivun uudelleenlataukseen asti.

Kaikki mallit käyttävät samaa luustoa ja [aseiden kiinnitystä](aseanimaatiot.md) kuin korttipaja. Askeleen jakso on 1,04 s. Isku alkaa `releaseMs` ennen simulaation osumaa. Kukin malli seuraa omia iskujaan ja osumiaan, vaikka seuraava tapahtuma koskisi toista sankaria. Voiton jälkeen elävät tanssivat. Tauko ja kelaus koskevat myös hengitystä. Tarkista siemenellä 55 kävely kohdassa 2,45 s, limittäiset osumat kohdassa 50,8 s ja voitto kohdassa 52,5 s.

## Mitä prototyyppi ratkaisee

[Simulaatio](../src/dungeon/simulation.mjs) muodostaa siemenestä 5 × 4 huoneen puun. Lähtöhuoneesta on kaksi ovea. Syvin lehti on pesä ja muut lehdet arkkukammioita. Pääreitti löytyy seuraamalla pesän vanhempia takaisin lähtöön. Sivupistoihin merkitään vain tarvittavat haarat, jotka ryhmä tutkii ennen pääreitillä etenemistä. Paluumatkalla jo tyhjennetyn huoneen tapahtuma ei toistu.

| Suunnitelma | Käytös | Voittoja / 1 000 | Kaatui ennen pesää |
| --- | --- | ---: | ---: |
| Suorin reitti | Ei sivuhaaroja | 820 | 3 |
| Yksi aarre | Lyhin poikkeama pääreitiltä, tasatilanteessa pienin huonetunnus | 862 | 2 |
| Kaikki aarteet | Tutki jokainen haara, jos ryhmä selviää | 732 | 45 |

Taulukko on [testin](../server/dungeon-raid.test.mjs) tulos siemenille 0–999, ei lupaus tuotannon voittotodennäköisyyksistä. Lyhyt poikkeama kannattaa usein: arkun parannus voi ylittää matkalla kärsityn vahingon. Pitkällä kierroksella parannus ei enää auta kaatunutta.

- Retken alussa Vesperillä on 116, Nyxillä 82 ja Astralla 88 HP. Hyökkäyksen pohjat ovat järjestyksessä 23, 31 ja 20. Näitä koearvoja ei lasketa pelaajien korteista.
- Ei vuoroja. Jokaisella on oma hyökkäyskello. Vesper, Nyx ja Astra palautuvat 3,24 / 3,68 / 2,92 sekunnissa, vihollinen 1,32 ja Varjolukki 1,16 sekunnissa. Aikajono poistaa kaatuneen tulevan iskun. Elossa oleva sankari osuu pohjallaan + 0–9. Vihollinen valitsee elävän kohteen ja tekee 14–24 vahinkoa, Varjolukki 24–34. HP ei laske alle nollan. Yösiiven HP on 34–48, Seittivahdin 51–65 ja Varjolukin 164–178.
- Arkku antaa 8–20 koekultaa ja palauttaa kullekin elävälle enintään 12 HP. Pesän edellisen pääreittihuoneen lähde palauttaa enintään 24 HP. Tilannerivillä näkyy todellinen yhteisparannus. Ensimmäinen koko ryhmän tappio päättää retken. Pesän voitto vaatii Varjolukin HP:n putoamisen nollaan.
- Kartalla, sisällöllä ja kunkin huoneen taistelulla on omat satunnaislukujonot. [Toistin](../src/dungeon/DungeonRaid.tsx) lukee tapahtumien aikaleimoja; ruudun ohittaminen tai kelaus ei arvo uutta tulosta.

[Kivilattia, muurit, kristallit ja seitit](../src/dungeon/terrain.ts) piirretään kerran karttaa kohden. [Viholliset ja arkku](../src/dungeon/actors.ts) ovat tätä koetta varten koodilla piirrettyä grafiikkaa. Esikatselun muotokuvat tulevat Pirstalen omista [hahmoista](../src/cards/heroes.mjs). [Kamera](../src/dungeon/draw.ts) seuraa ryhmää. Kultainen nuoli osoittaa sivuhaaraan, turkoosi pääreitille. Vain lähestyttävän huoneen kohde voi paljastua. Lattia himmenee pehmeällä soikealla alfamaskilla täysin läpinäkyväksi; koe ei laske jokaiselle kivelle näkölinjaa. Täyttä karttaa ei näytetä.

## Ehdotus tuotantoon – ei toteutettu

1. **Oma retkijono.** Lähettäjä valitsee luolaretken erikseen. Käytä [jonon](raid-saannot.md) saapumisjärjestystä ja omistajuus-, kunto- ja sukupolvitarkistuksia. Ehdotus: 1–12 pelaajaa ja yksi kortti pelaajaa kohden. Estä samaan aikaan toiseen taisteluun varattu kortti. Tyhjällä jonolla retkeä ei aloiteta. Valitse reitti liittymisen yhteydessä enemmistöäänellä, tasatilanteessa lyhyempi reitti. Reitti lukittuu lähtöhetkellä, joten lähetys ei odota seuraavaa äänestystä.
2. **Yksi palvelimen ratkaisu.** HP705 tallentaa tunnuksen, sääntöversion, siemenen, osallistujien korttikopiot, järjestyksen, sään, reitin ja alkamisajan. Sovita nykyinen taistelulaskenta huoneketjuun: siirrä HP ja kaatumiset huoneiden välillä, kunnioita rooleja, varusteita ja Ultimate-rajoja. Älä käynnistä joka huoneessa normaalia palkitsevaa raidikierrosta. Valitse loppuvastus [julkaistusta luettelosta](../src/cards/raidBosses.mjs).
3. **Yhteinen katselu.** Palvelin säilyttää ratkaistun tapahtumajanan. Julkinen näkymä saa alkamisajan, palvelinkellon, näkyvän lähialueen ja jo paljastuneet tapahtumat. Myöhässä liittyvä OBS saa viimeisimmän tilannekuvan ja siitä eteenpäin tapahtumat järjestysnumerolla; virkistys ei aloita uutta retkeä. Suurella ryhmällä näytä käytävässä etujoukko ja elossa olevien lukumäärä, kohtaamisessa kaikki paikat.
4. **Saalis ja kuluminen.** Ehdotus hyväksyttäväksi: arkkulöydöt ovat retken ajan ehdollisia ja lunastuvat vain voitosta. Aseta retkikohtainen saaliskatto tavallisen raidin talousvertailun perusteella ennen käyttöönottoa. Kuluta enintään yksi käyttökerta osallistunutta korttia kohti koko retkestä, ei huonetta kohti. Noudata Unique-poikkeusta. Kirjaa kuluminen, jako ja [tulosraportti](raid-tulokset.md) kerran samassa SQLite-transaktiossa. Yksilöi jako avaimella `(runId, slotId, rewardIndex)` ja palauta uusintapyynnölle sama kuitti.
5. **Hyväksyntä.** Ennen julkaisua tarkista yhden ja 12 pelaajan muodostelmat, samanaikainen liittyminen, varatun kortin vaihtoyritys, tappio ennen pesää, katkos kesken jaon sekä uusintapyyntö samalla profiililla. Vertaa kahden OBS:n tapahtumanumeroita ja HP:ta myös uudelleenliittymisen jälkeen. Hyväksytä ulkoasu ja palkintomalli erikseen; älä lisää koetta normaaliin kiertoon.

## Tarkistus

Aja `node --test server/dungeon-raid.test.mjs`. Testit tarkistavat yhteydet, haarat, saman siemenen uusinnan, aikajanan rajat, kertaluonteiset löydöt, HP-rajat sekä tappion vaikutuksen pesään pääsyyn. Kokeile esikatselussa siemeniä 55 ja 359, vaihda reittiä ja kelaa ennen osumaa ja sen jälkeen. Tarkista OBS:ssa läpinäkyvyys sekä vaalean että tumman videon päällä.
