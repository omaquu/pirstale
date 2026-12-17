# Usvavala-pakan löytö OBS:ssä

Valitse vain yksi selainlähde, jotta sama ilmoitus ei näy kahdesti. Käytä lähetyksen omaa kuvakokoa, esimerkiksi 1920 × 1080. Ilmoitus näkyy oikeassa yläkulmassa. Sen ulkopuoli on läpinäkyvä, eikä se sieppaa klikkauksia. Pienemmäksi erillislähteeksi sopii 640 × 300.

| Paikallinen osoite | Käyttö |
| --- | --- |
| [Esikatselu](http://127.0.0.1:5173/overlay/?preview=1&mode=drop) | Simuloitu löytö, avoin arvonta ja voitto. Kierros toistuu 32 sekunnin välein. Ei API-kutsuja, viestejä tai palkintoja. |
| [Pelkkä ilmoitus](http://127.0.0.1:5173/overlay/?obs=1&mode=drop) | Tyhjä, kun palvelimella ei ole aktiivista jakoa. |
| [Ilmoitus raidin mukana](http://127.0.0.1:5173/overlay/?obs=1&drops=1) | Ilmoitus näkyy myös raidien välissä. |

Nimetty löytäjä kirjoittaa **`!claim`** ilmoituksessa näkyvän palvelun chattiin ennen ajan loppua. Jos pakka vapautuu, muut voivat osallistua samalla komennolla. Avoimessa vaiheessa näkyy osallistujamäärä. Voittaja tai päättynyt jako näkyy enintään seitsemän sekuntia ilman komentoa. Selain ei arvo voittajaa eikä avaa pakkaa.

**Ääni ja liike.** Lisää osoitteen loppuun `&volume=0.35` (asteikko 0–1, oletus 0.6) tai `&mute=1`. Löytö, arvonnan alku ja voitto soittavat kukin oman lyhyen sävelkulun. Vanhat ilmoitukset ja samassa selainprofiilissa jo soitetut vaiheet eivät kilahda päivityksestä. Selaimen automaattisen äänentoiston esto voi vaimentaa äänet. Järjestelmän vähennetyn liikkeen asetus pysäyttää koristeanimaatiot, mutta aika päivittyy edelleen.

**Tietolähde.** Ilmoitus lukee neljän sekunnin välein vain `GET /api/drops` pelin API-osoitteesta ilman evästeitä tai kirjautumistunnisteita. Kello perustuu palvelimen aikaan ja paikallisesti kuluneeseen aikaan. Katkos ei pysäytä laskuria. `node --test server/drop-ui.test.mjs` tarkistaa määräajat ja äänten kertatoiston.
