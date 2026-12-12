# Verisinetti • esikatselu

`/overlay/?preview=1&boss=iki-turso&hud=1` näyttää koko esimerkkiasettelun. `hud=1` käy myös OBS-selaimen omassa osoitteessa. Ilman sitä Dev-säädöt → Bossin HP-palkki & overlay-korttipakka ohjaa kolmea valintaa erikseen. Tavallisen asennuksen oletus on pois päältä. Asettelussa on alhaalla vasemmalla vuoropakka (kärki ja seuraavat, piilossa olevien lukumäärä), keskellä HP ja oikealla bossikortti. Kokeile 1, 5 ja 12 pelaajaa tässä järjestyksessä.

Kehällä liikkuu kaksi punaista valojuovaa. Taitoa käytettäessä ne nopeutuvat ja kullanvärinen nimilaatta kertoo, mitä tapahtuu. Taitorivi korostuu myös tekstissä. Kun HP loppuu, animaatio poistuu ja sama korttipohja repeää. Vähennetty liike jättää staattisen kehyksen ja näyttää repeämän heti.

## Kuvien lähde ja tarkastus

Kaikki `public/cards/boss-seals/*.svg` ovat tätä projektia varten koodilla piirrettyä alkuperäistä vektoritaidetta. Lähde: `scripts/boss-seals.mjs`. Uudelleenluonti: `node scripts/boss-seals.mjs`. Ei ladattuja kuvia, fontteja, logoja tai kolmannen osapuolen kuvituslisenssejä. Käyttö projektin omilla ehdoilla. Kuvat ovat arvioitavana, eivät omistajan hyväksymiä. Alkuperäisiä wiki- ja muotokuvaresursseja ei muuteta. Koko testipöydän näyttävien wiki-kuvien sijaan korteissa näkyy oma sinetti. Lilithin ja Minotauruksen omat muotokuvat saavat pienen sinetin.

| Tiedoston tunnus | Sinetti |
|---|---|
| `iki-turso` | Aallokon kruunu |
| `spider` | Vihreä verkkolukki |
| `kalma` | Kallokuningas |
| `kitt` | Sähköinen visiiri |
| `sandworm` | Hammaspyörre |
| `gunslinger` | Aavikon tähti |
| `lilith` | Siivekäs veripisara |
| `godzilla` | Salaman halkaisema kaupunki |
| `muumipappa` | Silinteri sumussa |
| `wow-player` | Kuulokkeet ja näppäimistö |
| `minotaur` | Kultarengas |
| `mimic` | Ahne arkku |
| `kela` | Hylkäysleima |

Tekninen tarkastus: 13 erillistä SVG:tä, Chrome-dekoodaus, rasterointi ja `asset_report.py --expect-size 932x608 --require-alpha --json` läpäisty. `node --test server/raid-hud.test.mjs` tarkistaa tunnusten kattavuuden ja vuorojonon. Onnenpotti ei ole taistelubossi.
