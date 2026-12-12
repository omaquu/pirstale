# Raidistudio • paikallisen kokeilun suunnitelma

Pohja: `c684ae1` → `794ded6` (`anjovis/raid-studio`). Jälkimmäinen tallentaa 31 muuttunutta ja 27 uutta tiedostoa, mukana luovutusmuistio. Ei kloonausta, julkaisua, tietokannan muutoksia eikä uusia pomoja tuotantokiertoon ilman hyväksyntää.

## Työjako ja hyväksymisjärjestys

1. **HUD ja korttitaide / pääkehittäjä.** Testaa alkuperäinen Iki-Turso Dev-paneelista, 1 → 5 → 12 paikkaa. Tarkista vuoropakka, aktiivisen taidon nimi, ehjä ja revennyt kortti. Tee kuvitus jokaiselle taistelubossille, säilytä olemassa olevat muotokuvat. Punaisen kortin oma kehystehoste ei saa peittää HP:ta eikä tekstiä. Pienennetty liike ja läpinäkyvä OBS-rajaus.
2. **Pelaajien VFX / oma agentti.** Kaikki ase- ja taitoperheet, elementit, voitontanssi, saaliin valokeila, tuli ja kiertävä korttikehys. Erota visuaalinen kello osumien ratkaisusta. Vertaa tiheää 12 hengen tilannetta normaaliin.
3. **KELA / taisteluagentti.** Päätöskone, kielteinen toimeentulotukipäätös, työttömyyshakemus ja ennakoitava Karenssi. Yksi ratkaistu tapahtumajono HUD:lle ja taistelulle. Ei oikeita lomakkeita tai henkilötietoja. Koeajot voittoon ja tappioon; tarkista arkun avautuminen ennen saalista.
4. **Studio / käyttöliittymäagentti.** Erottele käynnissä oleva ja seuraava raidi, osallistujat, hallinta, moderointi ja lähetyksen esikatselu. Ehdotus myös pelaajan navigaatiolle. Säilytä tuttu näkymä rinnalla.
5. **Dungeon Raid / pelimuotoagentti.** Eristetty pelattava suunnitelma: jatkuva eteneminen, sokkelon haarat, riski ja saalis, kohtaamiset ja loppubossi. OBS näyttää vain ryhmän ympäristön pehmeästi häivytettynä. Ei tuotantopalkintoja.
6. **Iki-Turso / renderöintiagentti.** Jäljitä alkuperäinen tiedostoista ja Gitistä. Erota geometria, peitto, resoluutio, rasterointi ja jälkikäsittely. Älä korvaa alkuperäistä V2:lla.
7. **Integraatio / pääkehittäjä.** Tarkista selain, paikallinen API, palvelintestit, TypeScript, worker ja Pages polulla `/pirstale/`. Merkitse erikseen selaimella varmistettu ja OBS-sovelluksessa vielä tarkastettava. Pidä uusi sisältö erillään virallisesta kierrosta.
