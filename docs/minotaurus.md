
# Minotaurus

Avaa `/overlay/?preview=1&arena=minotaurus` mallikatselmukseen. Koko hahmo näyttää siluetin sorkista sarviin. Pää rajaa kuonon, silmät ja sarvet. Sivu näyttää kuonon ulottuvuuden ja kintereen kulman. Hahmoa voi kiertää vetämällä tai Kierrä-painikkeella. Sarvipusku, nyrkinisku ja osuma palaavat lepoon.

## Malli

`src/overlay/minotaur/minotaur-front.webp` on mallia varten luotu materiaalitutkielma. `sculpt.ts` määrittelee ruumiinosien poikkileikkaukset, etu- ja selkäpuolen syvyydet sekä niskan, hartioiden, kuonon ja sorkkien reliefin. Tutkielman värit siirretään näytteisiin mallin koordinaattien perusteella. Sarvilla on oma avaruudellinen kasvukäyrä. Harja koostuu kalloa ja niskaa seuraavista suippenevista karvatupsuista.

Pyöreät splatit rakentavat ihon ja karvan pinnan. Kulmikkaat splatit korostavat sorkkia, vyötä ja käsivarsikääreitä. Malli käyttää yhtä GaussianActor-piirtoerää. `studioMotion.ts` sitoo näytteet 13 niveleen. Nyrkinisku lähtee hartian kierrosta ja kyynärvarsi seuraa olkavartta. Sarvipuskun liike kulkee rintakehästä niskaan ja edelleen sarviin.

## Hyväksyntä

Tarkista kuonon pituus sivulta, sorkkien halkio edestä ja sarvien kaartuminen yläviistosta. Tarkista myös kainaloiden ja kyynärvarsien liitos nyrkiniskun ojennuksessa.

## Hiekkaportti

Avaa `/overlay/?preview=1&arena=minotaurus&view=raid`. Areena lataa saman Minotauruksen kuin hahmokatselmus. Hiekka käyttää pelin 12 korttipaikkaa. Hiekkakivimuuri, kaari ja kalliot rajaavat bossin lähtöpaikan pelikentän takaosaan.

Valitse pelaaja ja testaa sarvirynnäkkö, nyrkinisku ja pelaajan isku. Sarvirynnäkkö laskee sarvet pelaajan suuntaan ja liike kohdistaa valitun sarven osumapisteeseen. HP, osumareaktio ja iskuviiva käynnistyvät osumahetkellä. Palauta aloittaa testin uudelleen.

Minotaurus on valittavissa Adminin bossikierrossa. Live-raidi käyttää samaa Hiekkaporttia ja Gaussian-mallia. Palvelin ratkaisee sarvirynnäkön ja nyrkiniskun kohteet ja ajoituksen tiedoston `src/cards/minotaurCombat.mjs` asetuksilla.

Kolme erillistä dioraamaa löytyy osoitteesta `/overlay/?preview=1&scene=lahderauniot`. Lähderauniot, Kuukappeli ja Neonkuja voi kiertää selaimessa. Pohjat, muurit, kasvillisuus, silta ja auto ovat ympärikatseltavaa Gaussian-geometriaa. Neonkujan sade on erillinen kevyt efekti.

