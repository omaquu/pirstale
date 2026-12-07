# Minotauruksen koepöytä

Avaa [Minotauruksen hiekkakivikanjoni](https://omaquu.github.io/pirstale/overlay/?preview=1&arena=minotaurus). Kohdevalikossa on 12 pelaajaa. **Sarvirynnäkkö** tekee 16 vahinkoa ja **Nyrkinisku** 22. **Iske bossia** vähentää bossin HP:tä 30 pisteellä. Kuudennesta osumasta ilmestyy arkku. **Aloita alusta** palauttaa pöydän.

## Hahmon muoto

Viitekuvan tunnuspiirteet ovat leveä tumma naudan otsa, pitkä kuono, ylös kapenevat sarvet, paljas lihaksikas vartalo, nahkaiset käsivarsikääreet, edestä laskeutuva vaalenruskea talja sekä halkinaiset sorkat. `model.ts` kuvaa vartalon, raajojen ja pään poikkileikkaukset eri korkeuksilla. Muodosta niiden väliin jatkuva pinta ja muotoile rintalihakset, vatsalihakset, reidet ja nivelet pinnan siirroilla. Laske normaalit muotoillusta pinnasta. Otsan villa, poskiparta, sormet, kaksi sierainta ja taljan epätasainen helma saavat kukin oman geometriansa. Sarvet kasvavat leveästä tummasta tyvestä vaaleaan kärkeen.

Bossilla on käsissä vapaat sormet. Liike alkaa paino toisella jalalla, toinen olkapää edessä. `motion.ts` kääntää rintakehää, päätä ja käsiä erillisten nivelten ympäri. Iskun kohdalla animoidun sarven tai nyrkin pelikoordinaatti määrää tarvittavan etenemismatkan, myös pöydän laidoilla.

| Isku | Kosketus | Palautuminen | Osumakorkeus |
| --- | ---: | ---: | ---: |
| Sarvirynnäkkö | 1,04 s | 2,25 s | 1,27 peliyksikköä |
| Nyrkinisku | 1,24 s | 2,62 s | 1,20 peliyksikköä |

## Hiekka ja kivi

`arena.ts` rakentaa tuulen aaltoilevan hiekan kolmiohilalle, kivikerrokset pöydän reunoille sekä rapautuneet kiviryhmät bossin molemmille puolille. Käytä korttien omia koordinaatteja ja kiertokulmia laskemaan etäisyys lähimpään korttiin. Hiekan korkeus jää korttien alapuolelle. Kiveä ja kuivia heinätuppaita jätetään näkyviin muodostelman ulkopuolelle. Korkeat kalliot rajautuvat takareunaan, jotta 12 pelipaikkaa ja niiden kortit erottuvat.

| Pinta | Automaattinen splattimuoto |
| --- | --- |
| Hiekka, heinät, iho, villa, kangas ja sarven sileä osa | Pyöreä |
| Kallion lohkot ja kerrokset, irtokivet, sorkkaseinämät ja sarven tyven kovat harjanteet | Kulmikas |

Areenassa on 23 232 pyöreää ja 13 653 kulmikasta splattia. Merkitse muoto `Surface.dot`-kutsussa tai useamman pinnan ajaksi `Surface.shape`-kenttään. Käytä mallikoordinaattien normaalia valaistukseen ja splatin kvaterniota ellipsoidin asentoon. Pöytä ja hahmo ovat omia piirtokokonaisuuksiaan ja käyttävät yhteisiä dev-säätimiä. Alue syntyy deterministisesti testireitillä, ja samoja pisteitä käytetään uudelleen pöytää nollattaessa.

## Hyväksy uusi versio

Katso ensin koko pöytä, sitten bossin kasvot läheltä ja sivulta. Tarkista automaattinen splattimuoto, kosketus pelaajiin 1 ja 12, vahingot, pöydän nollaus ja arkku. Merkitse hyväksyntä bossin ulkoasulle ja areenalle erikseen. Tavalliseen tuntikiertoon lisääminen vaatii hyväksynnän jälkeen palvelimen bossirekisterin, saalissäännöt ja taistelutapahtumat.
