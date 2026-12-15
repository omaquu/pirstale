# Dungeon Raid · Seittiholvi, Sarvilehto ja Auringonhauta

**Erillinen paikallinen kokeilu.** Tavoite: pystyykö katsoja erottamaan pienestä lähetyskuvasta, milloin ryhmä poikkeaa hakemaan aarretta ja milloin se vaarantaa pääsyn Varjolukin pesään? Vertaa kahta reittivalintaa samalla siemenellä. Jos eroa ei huomaa ilman selostusta, muuta ensin haaran merkintää ja vasta sitten tasapainoa.

Kuvan lähtökohta on [Varjolukin luolan](splat-kohtauksen-resepti.md) terävä kivi ja taakse jäävät pilarit. Lattia on 2,5D-piirto, jonka päälle [retkikunta](../src/dungeon/PartyLayer.tsx) piirretään korttipajan ja raidin [PlayerGaussian-malleilla](../src/overlay/PlayerGaussian.tsx). Yksi lattialaatta on 104 × 54 pistettä viistosta. Maasto käyttää 520 × 312 pikselin ruudukkoa ja Gaussian-hahmot noin 560 × 336 pikselin piirtoa. Nimet, HP, vahinkoluvut ja löydöt piirretään erikseen ilman pikselöintiä. Kamera sovittaa mallien jalat, varjot ja HP-palkit samoihin pisteisiin. Hahmot tarvitsevat WebGL 2:n.

## Kokeile paikallisesti

Aja `npm run dev` repon juuressa tai käytä jo käynnissä olevaa Viteä.

| Alue | Huoneet ja kohtaamiset | Esikatselu | OBS, jatkuva demo |
| --- | --- | --- | --- |
| Seittiholvi (`vault`, myös oletus) | 5 × 4 · seittiparvi, yösiivet, seittivahdit, Varjolukki | [Kokeile](http://127.0.0.1:5173/overlay/?preview=1&mode=dungeon&seed=55&route=1&biome=vault) | [Selainlähde](http://127.0.0.1:5173/overlay/?obs=1&mode=dungeon&seed=55&route=1&biome=vault&loop=1) |
| Sarvilehto (`forest`) | 4 × 5 · pistoparvi, kuukiitäjät, kärpässienet, Minotaurus | [Kokeile](http://127.0.0.1:5173/overlay/?preview=1&mode=dungeon&seed=55&route=1&biome=forest) | [Selainlähde](http://127.0.0.1:5173/overlay/?obs=1&mode=dungeon&seed=55&route=1&biome=forest&loop=1) |
| Auringonhauta (`desert`) | 6 × 3 · skarabeet, korppisiivet, skorpionit, Hiekkamato | [Kokeile](http://127.0.0.1:5173/overlay/?preview=1&mode=dungeon&seed=55&route=1&biome=desert) | [Selainlähde](http://127.0.0.1:5173/overlay/?obs=1&mode=dungeon&seed=55&route=1&biome=desert&loop=1) |

- [Esikatselu](http://127.0.0.1:5173/overlay/?preview=1&mode=dungeon) näyttää sankarien HP:t, syvyyden pääreitillä ja retken löydöt. **Reitti** aloittaa saman kartan alusta uudella suunnitelmalla. **Tauko**, **Alusta**, **Seuraava tapahtuma**, aikajana ja nopeudet 1×/2×/4× muuttavat toistoa, eivät tulosta. **Uusi retki** kasvattaa siementä yhdellä. Voitto tai tappio jää näkyviin. Parametrilla `loop=1` sama retki alkaa uudelleen viiden pelisekunnin tulostauon jälkeen. Alue, siemen, reitti ja retkikunta säilyvät.
- [OBS](http://127.0.0.1:5173/overlay/?obs=1&mode=dungeon) näyttää vain lähialueen, HP-palkit ja tilannerivin. Selainlähteeksi käy 590 × 354 tai koko 1920 × 1080, jolloin kuva asettuu vasempaan alakulmaan. `obs=1` piilottaa säätimet myös silloin, kun molemmat liput ovat mukana.
- [Siemen 22](http://127.0.0.1:5173/overlay/?preview=1&mode=dungeon&seed=22): suorinta tietä ryhmä voittaa, yhden arkun reitillä se häviää pesässä, kaikkia arkkuja tavoitellessa jo ennen pesää. Oletussiemenellä **55** yhden arkun reitti tuottaa yhteensä 0,20 kolikkoa ja voiton kaikilla kolmella alueella. `seed` hyväksyy 1–9 numeroa.

Kumpikin selain pyörittää omaa kelloaan. Kyseessä **ei ole yhteinen palvelinraidi**. Koe ei luo osallistumisia, käsittele profiileja, kuluta kortteja tai siirrä kultaa, esineitä tai pakkoja varastoon. Löydöt nollautuvat retken vaihtuessa.

### Arkun jako ja häivytys

**Yksi arkku antaa ryhmälle yhteensä 0,20 kolikkoa.** Simulaatio pitää summat kokonaisina sentteinä. Se jakaa 20 senttiä tasan osallistujapaikoille ja kierrättää jakamatta jääviä senttejä arkuittain. Kolmen osallistujan ensimmäiset jaot ovat 7/7/6, 6/7/7 ja 7/6/7 senttiä. Kaatunutkin saa osuutensa, mutta ei parannusta. Jako perustuu paikkaan, ei näyttönimeen. Demossa on kolme paikkaa, puuttuvat asut korvataan esimerkeillä. Yhden hengen laskentatesti saa 20 senttiä; ilman osallistujia jakoa ei voi tehdä.

Yläpalkki näyttää retken kertymän. Avattaessa alhaalla näkyvät tämän arkun osuudet, voitossa ja tappiossa retken henkilökohtaiset summat. Suora reitti ei tuota kolikoita. Siemenellä 55 reitillä 2 Seittiholvissa ja Sarvilehdossa avataan viisi arkkua (1,00; osuudet 0,33 / 0,34 / 0,33), Auringonhaudassa seitsemän (1,40; 0,47 / 0,47 / 0,46). Kyse on nähtyjen löytöjen laskurista, ei varastoon kirjattavasta palkinnosta.

[Arkkuraita](../src/dungeon/simulation.mjs) sitoo kannen `open`-tapahtumaan ja jaon sitä seuraavaan `loot`-tapahtumaan. Arkku jää auki alkuperäiseen huoneeseen koko paluumatkan ajaksi. Seuraavan huoneen tunnus vaihtuu jo lähdettäessä, joten häivytys alkaa vasta poistumiskävelyn **lopussa**. Peittävyys laskee pehmeästi 1,4 sekunnissa, koko ei muutu. Kelaus palauttaa näkyvyyden ja osuudet samalta kellolta.

| Siemen 55, reitti 1 (ms) | Avaus | Jako | Perillä: 100 % | 50 % | Poissa |
| --- | ---: | ---: | ---: | ---: | ---: |
| Seittiholvi | 3650 | 4710 | 9160 | 9860 | 10560 |
| Sarvilehto | 23851 | 24911 | 29361 | 30061 | 30761 |
| Auringonhauta | 11813 | 12873 | 17323 | 18023 | 18723 |

### Retkikunnan ulkoasu ja toisto

Sivu hakee kerran [pelin asetuksista](../src/cards/practice.ts) määräytyvän julkisen pöydän (`GET /api/workshop/table?snapshot=1`, ilman evästeitä). [Mallivalinta](../src/dungeon/partyModels.mjs) käyttää järjestyksessä kolmea ensimmäistä kelvollista `round.slots[].draft`-korttia. Jos paikkoja ei ole, julkaistu `draft` kelpaa ensimmäiselle paikalle. Tyhjä oletus-Nyx ei ole julkaistu asu. Yhteysvirheen tai puuttuvien paikkojen varalta mukana on kolme eri [Perusasu](perusasu.md)-esimerkkiä: Vesperillä kilpi, Nyxillä sauva ja Astralla jousi. Julkinen kortti tuo pelaajan nimen, vartalon, kasvot, hiukset ja varusteet. Retken laskenta ei muutu. Nimilaatta ja raidin HP-palkki seuraavat jalkoja; sivupalkkia ei ole. Tiedot pysyvät samoina sivun uudelleenlataukseen asti.

Kaikki mallit käyttävät samaa luustoa ja [aseiden kiinnitystä](aseanimaatiot.md) kuin korttipaja. Askeleen jakso on 1,04 s. Isku alkaa `releaseMs` ennen simulaation osumaa. Kukin malli seuraa omia iskujaan ja osumiaan, vaikka seuraava tapahtuma koskisi toista sankaria. Voiton jälkeen elävät tanssivat. Tauko ja kelaus koskevat myös hengitystä. Tarkista siemenellä 55 kävely kohdassa 2,45 s, arkku kohdassa 5 s, parvi 12,31 s, limittäiset osumat 13,65 s ja voitto 58 s. Nämä ajat koskevat Seittiholvia. Testipöydän pikapainikkeilla voi siirtyä parveen, arkulle tai loppuvastukseen, jos ryhmä pääsee sinne asti. `route=0` valitsee suoran reitin, `route=1` yhden aarteen ja `route=2` kaikki aarteet.

## Mitä prototyyppi ratkaisee

[Simulaatio](../src/dungeon/simulation.mjs) muodostaa alueesta ja siemenestä huonepuun. Turkoosit nuolet näyttävät pääreitin ja kultaiset vinoneliöt sivuhaarat. Lähtöhuoneesta on kaksi ovea. Syvin lehti on pesä ja muut lehdet arkkukammioita. Pääreitti löytyy seuraamalla pesän vanhempia takaisin lähtöön. Sivupistoihin merkitään vain tarvittavat haarat, jotka ryhmä tutkii ennen pääreitillä etenemistä. Paluumatkalla jo tyhjennetyn huoneen tapahtuma ei toistu.

| Suunnitelma | Käytös | Voittoja / 1 000 | Kaatui ennen pesää |
| --- | --- | ---: | ---: |
| Suorin reitti | Ei sivuhaaroja | 744 | 0 |
| Yksi aarre | Lyhin poikkeama pääreitiltä, tasatilanteessa pienin huonetunnus | 830 | 0 |
| Kaikki aarteet | Tutki jokainen haara, jos ryhmä selviää | 579 | 82 |

Taulukko on Seittiholvin [testin](../server/dungeon-raid.test.mjs) tulos siemenille 0–999, ei lupaus tuotannon voittotodennäköisyyksistä. Lyhyt poikkeama kannattaa usein: arkun parannus voi ylittää matkalla kärsityn vahingon. Pitkällä kierroksella parannus ei enää auta kaatunutta.

- Retken alussa Vesperillä on 116, Nyxillä 82 ja Astralla 88 HP. Hyökkäyksen pohjat ovat järjestyksessä 23, 31 ja 20. Näitä koearvoja ei lasketa pelaajien korteista.
- Ei vuoroja. Jokaisella on oma hyökkäyskello. Vesper, Nyx ja Astra palautuvat 3,24 / 3,68 / 2,92 sekunnissa, vihollisten yksilölliset kellot ja HP määräytyvät `packs`-taulukosta. Ensimmäinen pääreitin kohtaaminen on kahdeksan ötökän parvi. Yösiipiä on kaksi, seittivahteja kolme. Yhden sankarin isku osuu enintään kolmeen elävään kohteeseen, joille jaetaan alkuperäinen vahinko. Kaatuneen hyökkäys poistuu aikajonosta. Yhteinen vihollispalkki näyttää elossa olevien määrän ja jäljellä olevan yhteis-HP:n.
- Arkku palauttaa kullekin elävälle enintään 12 HP. Pesän edellisen pääreittihuoneen lähde palauttaa enintään 24 HP. Tilannerivillä näkyy todellinen yhteisparannus. Ensimmäinen koko ryhmän tappio päättää retken. Voitto vaatii alueen loppuvastuksen HP:n putoamisen nollaan.
- Kartalla, sisällöllä ja kunkin huoneen taistelulla on omat satunnaislukujonot. [Toistin](../src/dungeon/DungeonRaid.tsx) lukee tapahtumien aikaleimoja; ruudun ohittaminen tai kelaus ei arvo uutta tulosta.

[Kivilattia, muurit, kristallit ja seitit](../src/dungeon/terrain.ts) sekä [metsän puut, pitkospuut, dyynit ja obeliskit](../src/dungeon/wilderness.ts) piirretään kerran karttaa kohden. [Viholliset](../src/dungeon/brood.ts) piirretään GaussianActorilla. Varjolukki käyttää raidin pakattua mallia, jalkoja ja hampaita. Minotaurus käyttää raidin puettua mallia ja luustoa, Hiekkamato raidin maanpäällistä pistepilveä ja leukojen niveliä. [Meripöydän arkku](../src/overlay/ikiTurso/IkiReferenceEffects.tsx) avaa kantensa ennen palkintotapahtumaa. [Kääntyminen](../src/dungeon/movement.mjs) käyttää lyhyintä kaarta ja porrastaa ryhmän lähdöt. Aseiden nivelet ohjaavat [valokehiä](../src/dungeon/lantern.ts). Näkyvyys seuraa huoneiden ja käytävien lattiarajoja, ei yksittäisiä kivikoristeita. Pelikamera häivyttää valon mustaan, OBS-lähde läpinäkyvään. Kohtaamiset ja osumat ratkaistaan aikajanassa, ei valaistuksen pikseleistä.

## Ehdotus tuotantoon – ei toteutettu

1. **Oma retkijono.** Lähettäjä valitsee luolaretken erikseen. Käytä [jonon](raid-saannot.md) saapumisjärjestystä ja omistajuus-, kunto- ja sukupolvitarkistuksia. Ehdotus: 1–12 pelaajaa ja yksi kortti pelaajaa kohden. Estä samaan aikaan toiseen taisteluun varattu kortti. Tyhjällä jonolla retkeä ei aloiteta. Valitse reitti liittymisen yhteydessä enemmistöäänellä, tasatilanteessa lyhyempi reitti. Reitti lukittuu lähtöhetkellä, joten lähetys ei odota seuraavaa äänestystä.
2. **Yksi palvelimen ratkaisu.** HP705 tallentaa tunnuksen, sääntöversion, siemenen, osallistujien korttikopiot, järjestyksen, sään, reitin ja alkamisajan. Sovita nykyinen taistelulaskenta huoneketjuun: siirrä HP ja kaatumiset huoneiden välillä, kunnioita rooleja, varusteita ja Ultimate-rajoja. Älä käynnistä joka huoneessa normaalia palkitsevaa raidikierrosta. Valitse loppuvastus [julkaistusta luettelosta](../src/cards/raidBosses.mjs).
3. **Yhteinen katselu.** Palvelin säilyttää ratkaistun tapahtumajanan. Julkinen näkymä saa alkamisajan, palvelinkellon, näkyvän lähialueen ja jo paljastuneet tapahtumat. Myöhässä liittyvä OBS saa viimeisimmän tilannekuvan ja siitä eteenpäin tapahtumat järjestysnumerolla; virkistys ei aloita uutta retkeä. Suurella ryhmällä näytä käytävässä etujoukko ja elossa olevien lukumäärä, kohtaamisessa kaikki paikat.
4. **Saalis ja kuluminen.** Ehdotus hyväksyttäväksi: arkkulöydöt ovat retken ajan ehdollisia ja lunastuvat vain voitosta. Aseta retkikohtainen saaliskatto tavallisen raidin talousvertailun perusteella ennen käyttöönottoa. Kuluta enintään yksi käyttökerta osallistunutta korttia kohti koko retkestä, ei huonetta kohti. Noudata Unique-poikkeusta. Kirjaa kuluminen, jako ja [tulosraportti](raid-tulokset.md) kerran samassa SQLite-transaktiossa. Yksilöi jako avaimella `(runId, slotId, rewardIndex)` ja palauta uusintapyynnölle sama kuitti.
5. **Hyväksyntä.** Ennen julkaisua tarkista yhden ja 12 pelaajan muodostelmat, samanaikainen liittyminen, varatun kortin vaihtoyritys, tappio ennen pesää, katkos kesken jaon sekä uusintapyyntö samalla profiililla. Vertaa kahden OBS:n tapahtumanumeroita ja HP:ta myös uudelleenliittymisen jälkeen. Hyväksytä ulkoasu ja palkintomalli erikseen; älä lisää koetta normaaliin kiertoon.

## Tarkistus

Aja `node --test server/dungeon*.test.mjs`. Testit tarkistavat yhteydet, haarat, saman siemenen uusinnan, aikajanan rajat, kertaluonteiset löydöt, HP-rajat sekä tappion vaikutuksen pesään pääsyyn. Kokeile esikatselussa siemeniä 55 ja 22, vaihda reittiä ja kelaa ennen osumaa ja sen jälkeen. Tarkista OBS:ssa läpinäkyvyys sekä vaalean että tumman videon päällä.
