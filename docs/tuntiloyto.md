# Usvavalan Tuntilöytö

Pelaajien kirjautuminen ja lähettäjän chat-valtuutus ovat eri asioita. Peli toimii ilman chattia. Kirjautumiseen tarvitaan toimiva palvelinympäristö sekä Twitchin ja Kickin rekisteröity paluuosoite `https://omaquu.github.io/pirstale/play/`. Älä tallenna avaimia tähän kansioon, GitHubiin, OBS:n osoitteeseen tai chattiin.

## Yksi maksuton jako tunnissa

- Valitse vain yksi lähetettävä kanava palvelimella: `PIRSTALE_DROP_PROVIDER=twitch` tai `PIRSTALE_DROP_PROVIDER=kick`. Ilman asetusta chat-arvontoja ei käynnistetä. Käynnistä `pirstale-hosted` uudelleen asetusten muutoksen jälkeen. Määritä myös kyseisen kanavan erillinen valtuutus alla olevan ohjeen mukaan.
- Lähetys pitää havaita käynnissä. Ensimmäinen arpa on tunnin kuluttua ensimmäisestä onnistuneesta live-havainnosta, ei palvelimen käynnistyksessä. Seuraava varaus on aikaisintaan tunnin kuluttua. Ei jonoutuvia palkintoja. Tyhjä osallistujalista tai suljettu Usvavala-pakka siirtää yritystä. Chat-jaon ollessa käytössä tavallinen henkilökohtainen katselupakka on pois päältä.
- Twitch: kanavan chatiin yhdistyneet käyttäjät voivat tulla valituiksi kirjoittamatta mitään. Chat-lista ei ole luettelo kaikista videon katsojista. Kick: pidä pelaajasivu auki ja kirjaudu Kickillä uudelleen päivityksen jälkeen. Viimeisten 90 sekunnin aikana palvelimeen yhteydessä olleet allekirjoitetut Kick-peli-istunnot voivat tulla valituiksi. Kumpikaan tapa ei todenna katselun kestoa. Tunti koskee lähetyksen jakoväliä.
- Kerro säännöt etukäteen: valitun nimi voi näkyä OBS:ssä ja chatissa. Valitulla on **90 sekuntia** kirjoittaa `!claim` samalta tililtä. Jos varausta ei lunasteta, muut voivat osallistua **60 sekunnin** ajan uudella `!claim`-viestillä. Ei nopeuskilpailua. Aiemmat viestit eivät osallistu, eikä saman käyttäjän toistosta saa lisäarpoja. Lopuksi yhdelle osallistujalle arvotaan koko pakka. Ilman osallistujia pakka jää jakamatta.
- Palkinto kirjataan alkuperäisen palvelun käyttäjätunnisteeseen, ei vapaasti kirjoitettuun nimeen. Avaa [Varasto](https://omaquu.github.io/pirstale/play/#inventory) samalla Twitch- tai Kick-tilillä. Ei ostoa, tilausta, lahjoitusta, kanavapisteitä tai rahallista lunastusta. Ei virallinen Twitch Drops -kampanja. Tarkista alustojen kampanjasäännöt ennen yleisötestiä.
- `PIRSTALE_DROP_EXCLUDE` on pilkuilla eroteltu luettelo pois jätettävistä näyttönimistä, esimerkiksi omat botit. Peliin bannattuja ei palkita. Palvelin on tarkoitettu yhdelle Node-prosessille ja yhdelle kanavalle; älä aja kahta chat-yhteyttä samaan kantaan.

## OBS

Valitse joko yksi erillinen läpinäkyvä selainlähde `/pirstale/overlay/?obs=1&mode=drop` tai lisää yhteisen raidipöydän osoitteeseen `&drops=1`. Älä käytä molempia yhtä aikaa. Koko 1920 × 1080. Kokeile ensin `/pirstale/overlay/?preview=1&mode=drop` ilman oikeita palkintoja. `GET /api/drops` näyttää vain ilmoitusvaiheen. HTTP-pyynnöllä ei voi lunastaa tai käynnistää arvontaa.
