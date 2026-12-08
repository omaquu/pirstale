# Pirstale · peli- ja designwiki

## Raidipöytä

| Osa | Toteutus ja tarkistus |
| --- | --- |
| [Varustekortit ja pudotusmahdollisuudet](varustekortit.md) | Koko kokoelman vaikutukset, ryhmäaurat ja eri pakkojen pudotustodennäköisyydet. |
| [Bossit ja areenat](../areenat-ja-bossit.md) | Alkuperäinen Gaussian-näkymä, pelikoordinaatit, varjoverkko, 12 korttipaikkaa ja OBS-rajaus. |
| [Gaussian-raidikartan rakentaminen](../gaussian-raidikartan-opas.md) | Meripöydän pohja, pinnat, 12 ankkuria, valot ja cinematic-kamera. |
| [Gaussian-pintojen rakentaminen](../splat-kohtauksen-resepti.md) | Pinnan normaalit, splattien peitto, muodot ja pikselitarkkuus. |
| [Iki-Turson liike ja meri](../iki-turso-motion.md) | Sukelluskulma, vedenpinnan kontakti, leviävä aalto, jäykkä pääpyyhkäisy ja majakan kierto. |
| [Minotauruksen hahmokatselmus](../minotaurus.md) | Tarkista sarvet, kuono, sorkat ja iskujen liikeradat erillisessä 3D-näkymässä ennen areenan suunnittelua. |
| [Jono ja sade](../raid-saannot.md) | Osallistujien järjestys, liittymisen kuittaus, sateen vaikutus vahinkoon ja voittosaaliiseen. |
| [Saaliinjako ja palkintopalli](../raid-tulokset.md) | Arkun, voittajien ja kaikkien osallistujien tulosten esitysjärjestys. |
| [Perusasu](../perusasu.md) ja [aseanimaatiot](../aseanimaatiot.md) | Kasvojen valinta, hiusväri, vaatteen istuvuus, luusto ja aseen kiinnitys. |
| [Korttien ulkoasu](../korttien-ulkoasu.md) | Yhteinen hahmo-, ase- ja varustekorttien piirto pakassa, palkinnoissa ja varastossa. |
| [Kaksintaistelut ja ranking](kaksintaistelu.md) | Asynkroninen haaste, otteluhistoria, livekatselu, uusinta ja kolme tuloslistaa. |

## Työjärjestys

1. Lukitse areenan lähde ja hahmon mittasuhteet. Tallenna liikeradan avainasennot peliyksiköissä. Sovita osuma, vedenpinta, kädet ja aseet ensin yhdelle hahmolle.
2. Anna palvelimen päättää kierroksen osallistujat, sää, osumat ja saalis. Käytä samoja tapahtumia testiraidissa, OBS:ssa ja tulosruudussa.
3. Tarkista jokainen areena täydellä 12 pelaajan pöydällä ja sivukulmasta. Testaa pienenkin liukusäädinarvon vaikutus. Pelaajan, aseen ja efektin lähtöpisteiden pitää pysyä yhdessä.
4. Näytä uusi bossi ensin omalla koereitillään. Julkaise hyväksytty bossi lisäämällä se `officialRaidBosses`-luetteloon tiedostossa `src/cards/raidBosses.mjs`. Iki-Turso ja Varjolukki ovat viralliset bossit. Adminissa voi vaihtaa automaattisen kierroksen järjestystä sekä seuraavien raidien vahinko-, kestävyys- ja HP-kertoimia.
5. Aja palvelintestit, yhteisen API-koodin tyyppitarkistus ja tuotantokäännös. Tarkista Pages-julkaisu ja mahdollinen HP705:n palvelinpäivitys [julkaisuohjeen](../../OHJE.md#julkaisu-ja-kirjautuminen) mukaan.

## WebGL-tarkistus

Mittaa samalla koneella ja kuvakulmalla tyhjä pöytä, 12 hahmoa sekä raskain isku. Kirjaa resoluutio, laitteen pikselisuhde, mediaani ja 95. persentiili ruutuajasta. Tavoite 60 Hz:n laitteella on 16,7 ms tavallisessa tilanteessa. Kirjaa myös heikomman koneen 30 Hz:n tulos. Selainpohjaisen ohjelmistorenderöinnin tulos soveltuu visuaaliseen regressiotestiin. Suorituskykytavoitteen hyväksyntä tarvitsee edustavalta näytönohjaimelta mitatun tuloksen.

Lataa kokeelliset areenat vasta niiden omalla reitillä. Uudelleenkäytä geometriaa ja materiaaleja, kokoa hiukkaset eräpiirroiksi ja vapauta render targetit näkymän vaihtuessa. Ratkaise osuma ja vahinko taistelun kellolla. Pudonneet ruudut voivat ohittaa animaation välikuvia vaikuttamatta tulokseen.


### Mitattu suorituskyky

Chrome, WebGL2 (ANGLE D3D11), GeForce RTX 4090, tuotantokäännös, 12 pelaajaa ja 1920 × 1080 piirtopuskuri. Jokaisessa mitatussa ruudussa rekisteröityi instanssien piirtokutsu.

| 15 sekunnin mittaus | Ruutuvälejä | Mediaani | 95. persentiili |
| --- | ---: | ---: | ---: |
| Iki-Turso levossa | 1 801 | 8,3 ms | 8,5 ms |
| Iki-Turson koko sukellus ja paluu | 1 783 | 8,3 ms | 8,5 ms |
| Minotauruksen rynnäkkö ja palautuminen | 1 801 | 8,3 ms | 8,4 ms |

Mittari on selaimen ruutuväli. Tulokset koskevat tätä laitetta ja valmiiksi ladattua areenaa. Mobiililaitteen ja OBS:n videokoostamisen kuormitus tarvitsee oman mittauksensa.
