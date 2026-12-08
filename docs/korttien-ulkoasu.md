# Korttien ulkoasu pakan avauksessa

Korttipajan korttivarasto määrittää avauksessa näytettävän kortin ulkoasun. Sama kortti käyttää samaa kuvitusta, elementtiä, harvinaisuuskehystä, taustaa ja arvoja kummassakin näkymässä.

| Kortti | Toteutus |
| --- | --- |
| Hahmo | Muodosta kortti palvelimelta palautuneen hahmorivin `draft`- ja `condition`-arvoista funktiolla `assembleCard`. Piirrä se varaston `MiniHeroCard`-komponentilla. Hahmon yksilöllinen tunniste yhdistää noston oikeaan varastoriviin. |
| Varuste | Hae nostettu tunniste `allConsumables`-luettelosta. Käytä komponenttia `EquipmentCardFace`, luokkia `collectible item-card` ja funktiota `equipmentCardPrint`. Ne määräävät kuvan, korttipohjan, reunuksen, varustepaikan, elementin ja ominaisuudet. |
| Ase | Käytä samaa varustekorttia. Aseen tiedot sisältävät myös taisteluroolin ja lisäarvot. |

Pakka palauttaa listan myönnetyistä korteista. Näytä jokainen listan esiintymä omana korttinaan, myös kaksi samaa esinettä ja hahmopakan bonusvarusteet. Korttipajan avaus ja OBS:n harvinaisen noston esittely käyttävät yhteistä `PackRewardCards`-komponenttia. Avausanimaatio ympäröi kortteja, joten korttipinta pysyy varastossa käytetyn näköisenä.

Tarkista hahmopakan hahmo ja molemmat bonusvarusteet, betapakan hahmo, ase ja varuste sekä tavallinen varustepakka. Vertaa avauksen ja varaston hahmon taustaa, harvinaisuusväriä, kuvitusta ja ominaisuuksia. Tarkista kapealla näytöllä, että korttirivit mahtuvat vieritettävään avausikkunaan.

## Korttipajan karuselli

Kortin kehyksen leveys ja korkeus ovat suhteessa 512:720 hahmoille, aseille ja varusteille. Korttipaikan koko määrää kehyksen mitat. Kaikkien korttien kuva-aukko käyttää hahmokortin `imageWindow`-mittaa ja sijaintia. Nimi sijoittuu kuvan yläpuolelle ja ominaisuusrivit sen alle. Vaakavieritys tuo seuraavat kortit näkyviin, ja varustamisen lentokortti aloittaa painetun kortin leveydellä ja pienenee tasaisesti molempiin suuntiin.

Korttipohja, harvinaisuuskehys ja kuva-aukon reunat piirretään kaikille korttityypeille yhteisellä `paintCardSurface`-funktiolla. Common-, Uncommon- ja Rare-pinnat ovat mattapintaisia. Legendary-kortin kultarakeet kimaltelevat kortin ulkoreunassa.

Tarkista ase- ja varustevälilehdet täydellä kokoelmalla sekä työpöydällä että 360 pikselin levyisessä ikkunassa. Mittaa kortin kehys paikallaan ja nuolipainikkeella selattaessa. Tarkista myös pisin nimi, kuvituksen reunat ja varustamisen lähtöruutu.
