# Raidin tulostaulu

Raidi näyttää ensin bossin kuoleman, arkun ja jokaisen palkintopakan lennon sen saaneelle hahmolle. Viimeisen pakan laskeutumisesta ja arkun animaation päättymisestä odotetaan vähintään 2,2 sekuntia ennen tulostaulua. Tappiossa tulos näkyy 2,2 sekuntia lopputuloksen jälkeen. Tulostaulu pysyy näkyvissä oletuksena kaksi minuuttia arkun ja palkintopakkojen jälkeen. Testipöydällä tulostaulun voi sulkea aiemmin. Sekä pelipöytä että jälkikäteen avattu OBS-overlay lukevat saman palvelimen kellon.

## Palkintopalli ja pelaajien panos

Kolme eniten vahinkoa tehnyttä korttia asetetaan palkintopallille. Kortti käyttää 1080p-näkymässä enintään 286 pikseliä leveyttä. Paina korttia avataksesi sen suureksi myös puhelimella. Voittaja seisoo keskellä, toinen vasemmalla ja kolmas oikealla. Kun osallistujia on yksi tai kaksi, näytetään heidän korttinsa. Käytä osallistumishetken tallennettua asua, harvinaisuutta ja kuntoa. Yhdistä raportti korttiin paikan tunnisteella `slotId`, sillä eri pelaajilla voi olla samanniminen hahmo.

Vahinkosarake sisältää omat osumat ja muille annetuista vahinkobuffeista ansaitun osuuden. Taistelumoottori jakaa buffin osuuden lyöjän ja antajan välillä. Taulukon buffiosuus kuuluu jo näytettyyn vahinkoon. Tasavahingolla aikaisempi pöytäpaikka ratkaisee järjestyksen.

Osallistumispanos lasketaan laskemalla yhteen pelaajalle hyvitetty vahinko, parannus ja kilven torjuma vahinko, ja jakamalla tämä kaikkien osallistujien yhteispisteillä. Taulussa näkyvät kaatuneetkin osallistujat ja jokaisen oma saalis. Kultabonusten järjestyksen määrää taistelumoottorin kokonaispanos.

## Tarkistus

1. Avaa Iki-Turson tai Kalman testipöytä ja valitse **Aarrearkku (Luutti)**. Painike käyttää kertakäyttöistä testipöytää. Kokeile lisäksi koko 12 pelaajan testiraidi.
2. Varmista, että palkintopalli ilmestyy vasta voittajien vastaanotettua pakkansa. Vertaa kaikkien rivien nimiä ja vahinkoa kyseisen kierroksen raporttiin.
3. Tarkista kapea selain, 720p ja 1080p. Pienessä ikkunassa taulukkoa voi vierittää. OBS-tilassa tulos poistuu kierroksen päättyessä.
4. Aja `node --test server/raid-results.test.mjs`, kun muutat arkun aikajanaa, palkintopakan lentoa tai vahingon jakamista.
