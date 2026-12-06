# Korttien ulkoasu pakan avauksessa

Korttipajan korttivarasto määrittää avauksessa näytettävän kortin ulkoasun. Sama kortti käyttää samaa kuvitusta, elementtiä, harvinaisuuskehystä, taustaa ja arvoja kummassakin näkymässä.

| Kortti | Toteutus |
| --- | --- |
| Hahmo | Muodosta kortti palvelimelta palautuneen hahmorivin `draft`- ja `condition`-arvoista funktiolla `assembleCard`. Piirrä se varaston `MiniHeroCard`-komponentilla. Hahmon yksilöllinen tunniste yhdistää noston oikeaan varastoriviin. |
| Varuste | Hae nostettu tunniste `allConsumables`-luettelosta. Käytä komponenttia `EquipmentCardFace`, luokkia `collectible item-card` ja funktiota `equipmentCardPrint`. Ne määräävät kuvan, korttipohjan, reunuksen, varustepaikan, elementin ja ominaisuudet. |
| Ase | Käytä samaa varustekorttia. Aseen tiedot sisältävät myös taisteluroolin ja lisäarvot. |

Pakka palauttaa listan myönnetyistä korteista. Näytä jokainen listan esiintymä omana korttinaan, myös kaksi samaa esinettä ja hahmopakan bonusvarusteet. Korttipajan avaus ja OBS:n harvinaisen noston esittely käyttävät yhteistä `PackRewardCards`-komponenttia. Avausanimaatio ympäröi kortteja, joten korttipinta pysyy varastossa käytetyn näköisenä.

Tarkista hahmopakan hahmo ja molemmat bonusvarusteet, betapakan hahmo, ase ja varuste sekä tavallinen varustepakka. Vertaa avauksen ja varaston hahmon taustaa, harvinaisuusväriä, kuvitusta ja ominaisuuksia. Tarkista kapealla näytöllä, että korttirivit mahtuvat vieritettävään avausikkunaan.
