# Minotauruksen koepöytä

Avaa [Minotauruksen basalttilabyrintti](https://omaquu.github.io/pirstale/overlay/?preview=1&arena=minotaurus). Valitse pelaaja **Kohde**-valikosta. Testaa kummatkin iskut keskipaikalle ja reunapaikoille 1 sekä 12. **Iske bossia** tekee 30 vahinkoa. Kuudes isku kaataa 180 HP:n testibossin ja käynnistää arkun. **Aloita alusta** palauttaa koko koepöydän. Varsinaisen tuntiraidin valikkoon Minotaurus voidaan ottaa visuaalisen hyväksynnän jälkeen.

## Geometria ja kuormitus

Koepöydän teemana on basalttilabyrintti. Alustan urat, messinkiset kehät, takaportti, pylväät, tulet ja korttien upotukset muodostetaan yhteensä 27 939 suunnatusta pintasplatista. Minotauruksessa on 28 617 splattia. Sarvet kaartuvat eteenpäin, renkaan ja silmien splatit seuraavat päätä. Pronssinen kaksiteräinen labrys seuraa oikeaa kättä. Ellipsoidien, kapenevien putkien, pintanormaalien ja terälevyjen rakennus on tiedostoissa `geometry.ts`, `model.ts` ja `arena.ts` hakemistossa `src/overlay/minotaur/`.

Areena luodaan vain koereitin ensimmäisellä avauksella ja uudelleenkäytetään saman sivun aikana. Renderöinti käyttää pöydälle ja bossille omia Gaussian-piirtoeriä, yhteistä paletti- ja dither-käsittelyä sekä kuusiosaista animoitua varjoverkkoa. Erillinen Minotauruksen JavaScript-paketti on tämän version tuotantokäännöksessä noin 6,2 kB gzip-pakattuna. Yhteiset raidikomponentit latautuvat erikseen.

## Liikkeet

| Isku | Ensimmäinen osuma | Toipuminen valmis | Vahinko |
| --- | --- | --- | --- |
| Sarvirynnäkkö | 1,04 s | 2,25 s | 16 |
| Labryksen isku | 1,24 s | 2,62 s | 22 |

Laske kohde `actorTransform`-funktion antamasta paikasta. Valitse se iskun alussa. `motion.ts` vie oikean sarven kärjen tai kirveen leikkaavan reunan kohteen x/z-koordinaatteihin animoidun nivelen kautta. Osumahetken korkeudet ovat noin 1,01 ja 1,34 peliyksikköä. Lukitse uuden hyökkäyksen aloitus toipumisen loppuun asti. Varmista sovitus uudelleen, jos muutat bossin kokoa, terää, sarvia tai luuston kiertokeskuksia.

## Hyväksyntä

Tarkista selaimessa taustan ja siluetin erottuvuus, 12 kortin luettavuus, osuman sijainti sekä HP-muutos. Testaa myös bossin kaato, arkun ilmestyminen ja koepöydän nollaus. Alueesta ja iskusta voi antaa erillisen hyväksynnän. Visuaalisen hyväksynnän jälkeen tuntiraidille tarvitaan vielä palvelimen taistelutapahtumat, vaikeustaso, saalis ja rekisteröinti julkaistujen bossien luetteloon.
