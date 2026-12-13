# Pelaajaefektit – hyväksyntää odottava esikatselu

[Avaa Varjolukin testipöytä](http://127.0.0.1:5173/overlay/?preview=1&boss=spider&playerFx=1). Uusi piirto on käytössä vain, kun osoitteessa on `playerFx=1`. Poista parametri ja päivitä sivu vanhaa versiota varten. Tämä ei ole pysyvä Dev-asetus. Erillinen arkistoitu Iki-Turson HTML-näkymä ei käytä näitä React-komponentteja.

1. **Liekit & Tulipallo**: seuraa korttia sen noustessa. Liekkien vaaleat ytimet, punaiset kärjet ja hiillos kulkevat kortin omassa koordinaatistossa. Latauksen päättyessä liekit vaihtuvat lentävään tulipalloon ja osumarenkaaseen.
2. **Ultimate**: Lilithin tumma kehä häipyy purkauksen alkaessa. **Testiraidi (12 pelaajaa)** näyttää lisäksi eri aseluokkia ja latauskehiä. [Korttipajassa](http://127.0.0.1:5173/korttipaja/?playerFx=1) voi tarkistaa otteen ja ammuksen suunnan eri kulmista.
3. **Aarrearkku (Luutti)**: kultakolikoilla on lyhyt valokeila, pakalla pidempi keila ja kruunu. Sankaripakan sävy on turkoosi, varustepakan kullanvärinen. Seuraa tansseja ja viimeisen pakan laskeutumista ennen tulosruutua.
4. Toista selaimen vähennetyllä liikkeellä. Uudet efektit näyttävät kiinteän tunnistekuvan oikean tapahtumaikkunan ajan. Tanssin lisäliike jää pois. Jo käytössä olevat pakan lennot, korttien käännöt ja käyttöliittymä eivät kuulu muutokseen.

## Millä tapahtumalla efekti piirretään?

`src/overlay/playerFx/` sisältää käsin kirjoitetun geometrian. Ulkoisia tiedostoja, kuvapintoja tai paketteja ei tarvita. `catalog.ts` tunnistaa nykyiset `skillEffects.ts`- ja `heroes.mjs`-tunnisteet. Palvelin määrää edelleen hyökkäykset, osumat, parannukset, saaliin ja palkintojen jaon. Piirto ei ajasta pelitapahtumia tai kirjoita kierroksen tilaa.

| Tapahtuma | Tunniste kuvassa |
| --- | --- |
| Aseeton, sirppi, kilpi ja miekka, kolmikärki | mustat iskuviivat, punainen kaksoiskaari, kultainen kilpi ja paineaalto, vastaviilto, kolme vesikärkeä |
| Jousi, reliikki, sauva | salama- tai kaksoisnuoli, käden mukana kulkeva valonsäde, tulipallo, jääkeihäs, vesipulssi, salama tai varjokuula |
| Torjunta, väistö, kriittinen osuma ja parannus | kuusikulmio, vetoviivat, tähtisäröt ja vihreä risti |
| Selia ja Lilith | violetit varjoliekit tai pinkki pimennys sekä erilliset purkausvaiheet |
| Nyx, Vesper, Iris, Mira | tähtisade ja valopilari, jääpyörre ja jääkruunu, haarautuva salama ja pilvi, meteori ja kipinäkehä |
| Lyra, Selene, Astra, Kira | nousevat merkit ja säteet, kuukaaret ja siunaus, aamun valo ja parannusristi, kolikkosade ja kultakehä |

`SplatFxList` säilyttää muut efektit entisellä piirtopolulla. `PlayerCasts` käyttää `startedAt`-aikaa, jos se on saatavilla. Raidin etäiskuilla käytetään muuten `sourceSlot`-hahmon `attackAt + releaseMs`-hetkeä. Ilman aikaleimaa ja yksiselitteistä lähettäjää lähtöhetki on tapahtuman ensimmäinen näyttö kuten alkuperäisessä piirtimessä. Tällainen paikallinen animaatio ei tiedä myöhäisen liittyjän tarkkaa välikuvaa. `travelDuration` ja aseen lähtöpiste säilyvät. Pelihahmon otetta, osumahetkeä tai vahinkoa ei muuteta.

`InkActors` piirtää saaliin ja torjunnat samaan erään. `cheerAt`, `lootWon` ja `goldAt` ohjaavat keiloja. Pelkkä kolikko näkyy 1,15 s ja pakka 2,25 s; sen jälkeen pakansaajalle jää pieni kehä. `PlayerGaussian` lisää neljä paikan tunnisteella valittua liikerataa nykyiseen vuoroaskeltanssiin. Sama muunnos siirtyy jokaiselle nivelelle ennen varjon päivitystä. Kaatunut ei tanssi.

## Rajat ja tarkistus

`Brush` käyttää uudelleen pisteitä ja väri- ja sijaintipuskureita. Loitsuilla on yksi piirtoerä (enintään 12 × 320 kolmiota), puolustuksella ja saaliilla yksi yhteinen erä (12 × 220), aktiivisella kortilla oma erä (580). Tyhjä erä piilotetaan, komponentin poistuessa puskuri vapautetaan. Ei uusia varjokarttoja tai kohtausvaloja.

Aja Node 24:llä `node --test server/player-vfx.test.mjs server/player-weapon.test.mjs server/raid-results.test.mjs`. Testit käyvät läpi luettelon aseet ja ultimatet, geometrian rajat, aseotteet, tanssit ja palkintojen ajoituksen. Tarkista erikseen OBS:n kuvanopeus, pienet näkymät ja omistajan hyväksyntä ennen oletuskäyttöä.
