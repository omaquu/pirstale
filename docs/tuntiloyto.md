# Tuntilöytö-luuttiboksi

Pelaajien kirjautuminen ja lähettäjän chat-valtuutus ovat eri asioita. Peli toimii ilman chattia. Kirjautumiseen tarvitaan toimiva palvelinympäristö sekä Twitchin ja Kickin rekisteröity paluuosoite `https://omaquu.github.io/pirstale/play/`. Älä tallenna avaimia tähän kansioon, GitHubiin, OBS:n osoitteeseen tai chattiin.

## Yksi luuttiboksi tunnissa (Twitch, Kick tai molemmat yhdessä)

- Valitse palvelimella `PIRSTALE_DROP_PROVIDER=twitch`, `PIRSTALE_DROP_PROVIDER=kick` tai molemmat samaan aikaan `PIRSTALE_DROP_PROVIDER=both`. Jos `PIRSTALE_DROP_PROVIDER=twitch` on asetettu ja myös Kickin chat-asetukset (`KICK_CHAT_*`) on määritetty, molemmat chatit yhdistetään automaattisesti samaan luuttiboksiin. Ilman asetusta chat-luuttibokseja ei käynnistetä. Käynnistä `pirstale-hosted` uudelleen asetusten muutoksen jälkeen.
- Lähetys pitää havaita käynnissä vähintään yhdellä yhdistetyllä alustalla. Ensimmäinen luuttiboksi ilmestyy tunnin kuluttua ensimmäisestä onnistuneesta live-havainnosta, ei palvelimen käynnistyksessä. Seuraava luuttiboksi ilmestyy aikaisintaan tunnin kuluttua. Ei jonoutuvia palkintoja.
- Kun luuttiboksi ilmestyy ruudulle ja chattiin, katsojilla on **2 minuuttia (120 sekuntia)** aikaa osallistua kirjoittamalla `!claim` (yksi osallistuminen per tili; sekä Twitch- että Kick-katsojat voivat osallistua samaan arkkuun).
- Ajan päättyessä aarrearkku avautuu ja arpoo palkinnon (vain korttipakkoja ja kolikko):
  - **85 %**: **1 kolikko** (`1,00` kultaa), joka jaetaan tasan kaikkien `!claim`-osallistujien kesken.
  - **10 %**: **1 Equipment-korttipakka (5 %) tai Arsenal-korttipakka (5 %)** — jokaiselle `!claim`-osallistujalle heitetään noppanumero (1–100) ja korkein heitto voittaa korttipakan Varastoon.
  - **5 %**: **1 Usvavala-hahmokorttipakka** — korkein `!claim`-noppanumero (1–100) voittaa pakan avattavaksi Varastossa.
- Arkun voi myös käynnistää heti käsin ja sen ruutusijaintia voi säätää Admin-paneelin **OBS & Luuttiboksi** -välilehdellä.
- Ilman osallistujia luuttiboksi katoaa jakamatta palkintoa.
- Palkinto kirjataan alkuperäisen palvelun käyttäjätunnisteeseen, ei vapaasti kirjoitettuun nimeen. Avaa [Varasto](https://omaquu.github.io/pirstale/play/#inventory) samalla Twitch- tai Kick-tilillä.
- `PIRSTALE_DROP_EXCLUDE` on pilkuilla eroteltu luettelo pois jätettävistä näyttönimistä, esimerkiksi omat botit. Peliin bannattuja ei palkita.

## OBS

Valitse joko yksi erillinen läpinäkyvä selainlähde `/pirstale/overlay/?obs=1&mode=drop` tai lisää yhteisen raidipöydän osoitteeseen `&drops=1`. Älä käytä molempia yhtä aikaa. Koko 1920 × 1080. Kokeile ensin `/pirstale/overlay/?preview=1&mode=drop` ilman oikeita palkintoja. `GET /api/drops` näyttää vain ilmoitusvaiheen. HTTP-pyynnöllä ei voi lunastaa tai käynnistää arvontaa.
