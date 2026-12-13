# Verisinetti • esikatselu

`/overlay/?preview=1&boss=iki-turso&hud=1` näyttää koko esimerkkiasettelun. `hud=1` käy myös OBS-selaimen omassa osoitteessa. Ilman sitä Dev-säädöt → Bossin HP-palkki & overlay-korttipakka ohjaa kolmea valintaa erikseen. Tavallisen asennuksen oletus on pois päältä. Asettelussa on alhaalla vasemmalla vuoropakka (kärki ja seuraavat, piilossa olevien lukumäärä), keskellä HP ja oikealla bossikortti. Kokeile 1, 5 ja 12 pelaajaa tässä järjestyksessä.

Kehällä liikkuu kaksi punaista valojuovaa. Taitoa käytettäessä ne nopeutuvat ja kullanvärinen nimilaatta kertoo, mitä tapahtuu. Taitorivi korostuu myös tekstissä. Kun HP loppuu, animaatio poistuu ja sama korttipohja repeää. Vähennetty liike jättää staattisen kehyksen ja näyttää repeämän heti.

## Bossikorttien kuvitukset

[Hyväksytty kuvitustyyli ja kehotepohjat muille korttityypeille](korttikuvituksen-tyyli.md)

Avaa `/overlay/?preview=1&mode=boss-cards#kela` tai Raidikeskuksen kuvagalleria. Valitse kuva, kokeile taitoa, revi ja palauta kortti. Galleria näyttää viiden pelaajan vertailu-HP:n, ei käynnissä olevan raidin tilaa. Testipöydällä kortti lukee HP:n raidista. Molemmissa näkymissä käytetään samaa `BossCard25D`-komponenttia.

Kaikilla 13 taistelubossilla on oma kuvitus. Onnenpotti ei ole taistelubossi. Hermes ImageGenin `openai-codex`-liitäntä generoi PNG:t ennakkoon ChatGPT:llä; pelissä ei tehdä generointikutsuja. K.I.T.T.:n kuvassa on oma futuristinen kilpa-auto, Godzillan kuvassa sarvekas myrskykolossi. Muumipapan kortti on uusi maalaus käyttäjän toimittamasta mallikuvasta (valkoinen hahmo, musta silinteri, valkoinen nauha ja keppi). Kuvat ovat arvioitavia teematulkintoja. Vanhoja `boss-seals`-vektorisinettejä ei näytetä kuvien päällä.

[Kuvaluettelo](boss-art.json) sisältää lähdekuvien nimet, mitat, kehotteet ja SHA-256-tarkisteet. Alkuperäiset 1536 × 1024 PNG:t ja JSON-sivutiedostot ovat työkopion vieressä kansiossa `../Raidistudio-esikatselu/ImageGen/`. Käyttöön sovelletaan generointipalvelun ehtoja; kuvituksia ei ole hyväksytty julkaistavaksi. `python scripts/prepare-boss-art.py ../Raidistudio-esikatselu/ImageGen` (Pillow) tarkistaa PNG:t ja tuottaa 932 × 608 WebP-tiedostot kansioon `public/cards/boss-art/`. Kortin 466 × 304 kuvaikkuna ja repeämä käyttävät samaa rajausta. `node --test server/raid-hud.test.mjs` tarkistaa kattavuuden ja tarkisteet.
