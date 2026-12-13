# KELA · Päätöstehdas (esikatseluehdotus)

[Koepöytä](http://127.0.0.1:5173/overlay/?preview=1&boss=kela). Ei tuotantokierron, ylläpidon tai Peliwikin bossi. Oma satiirinen vuoronumerokone, ei viraston ilmettä tai tunnusta.

## Mallisuunnitelma

Mittakaava ja pintapeiton vertailu: Iki-Turson hyväksytty soikio ja Varjolukin pelikuva. Koneen etukuva: kellastunut kuvaputki, vihainen merkkivalokatse, päätöstulostin ja punainen jättileimasin. Sivut: nivelvarret ja tuuletusritilät. Takakuva: suljettu huoltoluukku johtoineen. Arkistokaapit takakaaren sisään; lämmin ja kylmä palveluvalo sivuille. Laatoitettu lattia y = 0, `seaRadii`, leikkausreuna, kaikki 12 paikkaa `formation.ts`:stä. Keskitys oletusosumaan [0, 1.62, −1.85]. Tarkistus pöytäkameralla edestä, sivulta ja takaa, pelin oletusruudukossa (2 px). Kulmikas, normaalin mukaan litistetty metallilevy ja paperi, pyöreät johdot ja lamput. Kiinteiden splattien säde noin 0,78 × väli; tiheämmät korostukset ja listat. Ei erillistä dither-päällekkäiskäsittelyä.

## Aikajana ja tasapaino

`createPracticeRaid()` ajaa saman `server/workshop-core.mjs`-moottorin eristetyssä muistissa. Myös yhden iskun testinappi kutsuu `resolveBattle`-funktiota, mutta ei jaa saalista eikä käynnistä uutta vuoroa. Pöytä lukee `kela_move`-tapahtuman `kelaMove`- ja `kelaTargets`-kentät sekä `kela_hit`-tapahtumien osumat, HP:n, suojan ja väistöt. Lähdeajoitukset: `src/cards/kelaCombat.mjs`.

| Taito | Osuma aloituksesta | Perusvahinko | Vaikutus |
| --- | ---: | ---: | --- |
| `hylkays` · Kielteinen toimeentulotukipäätös | 1 450 ms | 23 | Yksi hylätty lomake. Aktiivinen tankin haasto ohjaa kohteen. |
| `hakemusrumba` · Työttömyyshakemukset | 1 750 ms | 8 | Kaikki elossa olevat. Osuneen sankarin seuraavan vuoron hyökkäys-, tuplaisku- ja vahinko-Ultimate-kerroin 0,70 (`paperwork`). Väistö estää myös heikennyksen. |
| `karenssi` · Karenssi | 2 850 ms | 56 | Punainen kohderengas ja jättileima. Haasto, kilpi ja väistö toimivat. |

Viidellä kortilla 675 HP, muuten yhteinen `bossHpFor`. Kulta −40 %, tuli ja salama +30 %. Perusvahinko kerrotaan tavallisella 1–12 pelaajan kokokertoimella ja vaikeudella 1,20 ennen yhteisiä suojia, kriittisiä osumia ja sääkorjausta. Sade on yhteinen `rain`, ei oma sääntö. Palautusluukku toimittaa yhteisen arkun, jonka kansi aukeaa 3 550 ms kukistumisesta ennen palkintolentoja.

## Tarkistus

`node --test server/kela-raid.test.mjs`: julkaisurajaus, ajoitus, 1/5/12 pelaajaa, heikennyksen kesto ja väistö, erillisiskut, voitto saaliineen ja tappio. Koepöydässä testaa ensin liikkeet erikseen ja palauta pöytä ennen kokonaista testiraidia. Sivuista saa näkymän hiirellä vetämällä, zoomauksen rullalla.

Kaksi kiinteää Gaussian-erää: areena 12 653 ja kone 9 219. Korttikehä on 0,078 yksikköä pelikentän alapuolella, jotta splattien syvyys ei peitä kortteja. Kehitysnäkymässä Chrome / RTX 4090, 1 920 × 1 080, DPR 1, 12 pelaajaa ja 120 ruutuväliä: levossa mediaani 8,1 ms ja p95 18,7 ms; Karenssin ennakoinnissa 8,2 ms ja 21,6 ms. Lyhyt selaintesti, ei OBS:n suorituskykylupaus. Kapealla 390 px näytöllä pöytä mahtuu kuvaan testipaneeli suljettuna, mutta 12 nimikilpeä menevät osin päällekkäin.

[HUD ja uudet pelaajaefektit yhdessä](http://127.0.0.1:5173/overlay/?preview=1&boss=kela&hud=1&playerFx=1).