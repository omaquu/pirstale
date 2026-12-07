# Raidin osallistujajono ja vesisade

## Pelaajan paikka seuraavalla pöydällä

Yhdelle bossille mahtuu 12 pelaajaa. Korttipajan **Lähetä kortti** täyttää ensin vapaan paikan. Täyden pöydän jälkeen ensimmäinen uusi pelaaja saa jonosijan 1. Korttipaja näyttää oman sijan ja julkisen jonon pituuden. Pelaaja voi päivittää jonossa olevaa korttia menettämättä paikkaansa tai perua varauksen **Poistu jonosta** -painikkeella.

Seuraavan bossin ilmoittautumisen alussa palvelin ottaa jonosta enintään 12 käyttökelpoista korttia saapumisjärjestyksessä ennen uusia liittyjiä. Kortin omistajuus, sukupolvi, jäljellä oleva käyttöikä ja korjaustila tarkistetaan uudelleen. Pelaajan selain saa olla suljettuna. Käyttöikä kuluu vasta toteutuneessa taistelussa. Jos jonoa on jäljellä, se jatkuu seuraavalle bossille samassa järjestyksessä.

Palvelin tallettaa paikat ja jonon samaan pöytätilaan ja käsittelee kirjoitukset järjestyksessä. Julkinen OBS-viesti näyttää jonon pituuden. Pelaajan yksityinen vastaus sisältää oman jonosijan.

## Vesisateen vaikutus

Kierroksen alussa palvelin arpoo sään kerran. Sateen todennäköisyys on 30 %. Sää säilyy palvelimen pöytätilassa, joten uudelleen liittyminen tai OBS:n avaaminen kesken taistelun näyttää saman sään.

| Vaikutus | Pelisääntö |
| --- | --- |
| Bossin osuma | Kerro vahinko luvulla 1,30 ja pyöristä kokonaisiin HP-pisteisiin. Tämä koskee myös Kalman pääkallojen osumia. |
| Voittokulta | Kerro pelaajille jaettava kultapotti luvulla 1,30. |
| Pakat | Jokaisella voitetulla pakalla on 30 % mahdollisuus saada toinen samanlainen pakka samalle pelaajalle. Näin pakkoja tulee pitkällä aikavälillä 30 % enemmän. |
| Tappio | Voittosaalista ei jaeta. |

OBS näyttää sadesäännön kierroksen tilapalkissa. Meripöydällä vesisade ohjaa pisaroita ja niiden vesirenkaita. Muilla areenoilla sadekenttä käyttää yhtä GPU:lla liikutettua viivajoukkoa. Vähennetyn liikkeen tila säilyttää säätekstin ja pelisäännöt.

## Tarkista muutoksen jälkeen

Aja `node --test server/raid-weather-queue.test.mjs` projektin juuresta. Testi lähettää 27 korttia yhtä aikaa, avaa palvelimen uudelleen ja tarkistaa järjestyksen kolmen bossin yli. Se tarkistaa myös perumisen, loppuun kuluneen kortin ohituksen, vanhan tallenteen sekä sateen vaikutukset kummankin bossin vahinkoon ja kirjattuun saaliiseen. [Palkintopallin ajoitus](raid-tulokset.md)
