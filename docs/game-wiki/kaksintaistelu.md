# Kaksintaistelut, uusinnat ja tuloslistat

[Pelaajasivun kaksintaistelut](https://omaquu.github.io/pirstale/play/#duels)

## Jätä kortit pöydälle

1. Avaa **Kaksintaistelut**, valitse pöytään 1–3 omaa, käyttökelpoista hahmokorttia ja etsi vastustaja hänen pelaajanimellään. Valintajärjestys määrää korttien paikat pöydällä. Hahmon ase ja varusteet tulevat mukana.
2. Paina **Lähetä haaste**. Palvelin tallentaa kopion haastajan korttien senhetkisestä tilasta. Haaste säilyy 72 tuntia, vaikka haastaja sulkee selaimen. Odottavan haasteen voi perua.
3. Vastaanottaja näkee saapuneen haasteen ja valitsee yhtä monta omaa korttia. Hän voi hyväksyä tai hylätä haasteen. Molempien kokoonpanot paljastuvat hyväksyttäessä. Pelaajat säilyttävät korttiensa omistuksen.
4. Katsomassa oleva osallistuja näkee ottelun sen nykyisestä hetkestä. **Omat ottelut** näyttää kesken olevan ottelun ja jälkeenpäin voiton, tappion tai tasapelin. **Katso uusinta** toistaa samat kortit ja osumat. Katselussa voi pysäyttää, kelata, palata suoraan lähetykseen ja siirtyä lopputulokseen.

## Yhteinen palvelin

Yhteiset vastustajat, haasteet ja tulokset edellyttävät pelin Worker-palvelinta sekä D1-migraatiota `0004_duels.sql`. Tuotannossa kirjoitukset perustuvat tunnistautuneeseen Twitch- tai pelaajatiliin. Selainpaikallisen esikatselun tiedot ovat selaimen omassa tallennustilassa. Kehityspalvelinta voi käyttää kahden erillisen selainprofiilin testiin.

| Osa | Vastuu |
| --- | --- |
| `src/player/DuelRoom.tsx` | Hahmojen ja vastustajan valinta, tulevat ja lähtevät haasteet, otteluhistoria ja tuloslistat. Näytä hahmot varaston `MiniHeroCard`-komponentilla. |
| `server/duels.mjs` | Tarkista osallistuja, omistus, kortin käyttökelpoisuus, määräaika ja joukkueen koko. Luo kokoonpanojen kopiot ja ratkaise ottelu samalla tallennetulla siemenellä. |
| `duel_matches` | Säilytä haastaja, vastaanottaja, tilasiirtymä, kokoonpanot, ottelun alku, sääntöversio ja aikaleimatut tapahtumat. Vastaanottajan hyväksyntä lukitsee tuloksen kerran. |
| `src/player/DuelReplay.tsx` | Näytä molemmat joukkueet, HP, hyökkäykset, kriittiset osumat, parannukset ja väistöt samasta talletetusta tapahtumalistasta. Suoran lähetyksen alkukohta perustuu palvelimen kelloon. |
| `duel_players` | Tallenna julkinen pelaajatunniste ja indeksoidut pisteet. Listan nimet ja pisteet ovat julkisia. Ottelun kortit ja tapahtumat saa vain osallistuja. |

## Ottelun säännöt

Käytä pelin `cardStats`-arvoja ja nykyisiä varusterajoja. Kortit aloittavat täydellä ottelu-HP:llä. Nopeus ja siemenestä arvottu lisä määräävät toimintajärjestyksen. Hyökkäys kohdistuu elossa olevaan viholliseen. Kriittinen osuma, väistö, tuplaisku ja parannus käyttävät kortin arvoja. Kun joukkue kaatuu, ottelu päättyy. Jos molemmilla joukkueilla on kortteja jäljellä 30 kierroksen jälkeen, vertaa jäljellä olevan HP:n osuutta joukkueen kokonais-HP:stä. Tasatulos kirjataan tasapeliksi.

## Tuloslistat

| Lista | Pisteytys |
| --- | --- |
| Voitot | Kaksintaisteluvoitot. Hyväksynnän uudelleenlähetys ja uusinnan katselu säilyttävät jo kirjatun tuloksen. |
| Suurin varasto | Omistetut hahmo-, ase- ja varustekorttien kappaleet. Avaamattomat pakat lasketaan vasta avaamisen jälkeen. Sekä käytössä olevat että varastossa vapaina olevat varusteet kuuluvat summaan. |
| Vahvin kokoelma | Kolmen parhaan hahmokortin yhteispisteet. Kortin pisteet ovat `attack + shield + heal + vitality / 5 + speed` sen laillisesti varustetussa kokoonpanossa. |

Tasapisteillä pelaajat jakavat sijan. Näytä 50 parasta sekä oma sija. Vanhojen profiilien kokoelmapisteet täytetään palvelimella erissä.

## Tarkista ennen seuraavaa julkaisua

- Käytä kahta eri pelaajaa saman kehityspalvelimen kautta. Lähetä haaste, sulje haastajan selain, hyväksy toisella tilillä ja palaa ensimmäisenä pelaajana uusintaan.
- Vertaa lopputulosta, korttien HP:tä ja tapahtumia molemmilla tileillä. Tarkista myös tauko, kelaus, pieni näyttö ja taulukon kolme välilehteä.
- Testaa peruminen, vanheneminen, kaksoishyväksyntä, toisen pelaajan kortin valintayritys ja kolmannen tilin pääsy yksityiseen uusintaan. Aja palvelintestit, Worker-tyyppitarkistus ja tuotantokäännös.
