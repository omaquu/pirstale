# Pirstale · käyttöliittymän uudistus

## Paikallinen kokeilu: ylläpito

[Avaa Raidikeskus](http://127.0.0.1:5173/admin/?studio=1) paikallisen Viten kanssa. [Vanha ylläpito](http://127.0.0.1:5173/admin/) on edelleen oletus. Kokeilu hyväksyy vain paikallisen osoitteen ja saman alkuperän pelirajapinnan. Painikkeet muuttavat oikeaa paikallista peliä. Otsikon aika kertoo viimeisestä onnistuneesta päivityksestä.

- **Raidikeskus:** pöydän bossi, vaihe, ryhmä ja jono tulevat samasta tilannekuvasta. *Avaa liittyminen* koskee pöydällä näkyvää bossia. *Seuraava bossi* näyttää palvelimen ilmoittaman tulevan vuoron. Bossit-osiossa *Valitse seuraavaksi* muuttaa vuoroa avaamatta uutta kierrosta.
- **Kausi ja kierto**, **Pelaajat**, **Kortit ja pakat** ja **Testipöytä** käyttävät nykyisiä ylläpitotoimintoja. Palvelin määrää moderointioikeudet. Kopioitava OBS-osoite on tavallinen raidipöytä. Kela ja luolasto ovat erillisiä paikallisia kokeiluja, eivät valintoja viralliseen kiertoon.

## Ehdotus: pelaajasivu

**Raidi → valitse kortti → liity → seuraa paikkaa → katso saalis.** Pidä aktiivinen kortti, liittymisaika ja yksi vaiheeseen sopiva painike näkyvissä. Näytä palvelimen vahvistama paikka tai jonosija heti painikkeen kohdalla. Täydellä pöydällä kerro ennen liittymistä, että pelaaja siirtyy jonoon.

- **Vähintään 1024 px:** sivuvalikko (Raidi, Kokoelma, Kauppa, Vaihto, Kaksintaistelut, Kasino, Peliwiki), keskellä ryhmä ja oikealla aktiivinen kortti. Korttipajaan pääsee kortista.
- **700–1023 px:** ylävalikko ja kaksi palstaa. Kortin tiedot avautuvat samaan näkymään. **Alle 700 px:** yksi palsta, alavalikossa Raidi, Kokoelma, Kauppa ja Lisää. Liittymispainike jää alavalikon yläpuolelle. Vähintään 44 px kosketuskohteet, näkyvä näppäimistökohdistus ja paluu samaan korttiin.

## Ehdotus: OBS

Pidä selainlähde läpinäkyvänä ja ilman ylläpitopainikkeita. Esikatselussa vaihdetaan näkymää: **Liittyminen → Taistelu → Saalis**. Lähetyksessä vaihe vaihtuu palvelimen tapahtumista. Ylhäällä näkyvät bossi, sää ja ajastin tai elämäpalkki; alareunassa pelaajien nimet omien paikkojen kohdalla. Näytä tulokset vasta [saaliinjaon](raid-tulokset.md) yhteydessä.

Suunnittele 1920 × 1080 -kehykselle, jätä 5 % turvamarginaali ja skaalaa yhtenäisesti 1280 × 720 -kokoon. Kapeammassa rajauksessa siirrä sää toiselle riville, älä leikkaa kortteja. Tarkista tyhjä ja täysi 12 pelaajan pöytä, pitkä nimi, aikakatkaisu ja uudelleenyhdistäminen. Vertaile molempien näkymien osallistujajärjestystä [jonosääntöihin](raid-saannot.md).
