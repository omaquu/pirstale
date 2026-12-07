---
name: pirstale-splat-scenes
description: Build, revise and test Gaussian-splat pixel-art dioramas, Three.js boss models and 12-seat raid arenas for Pirstale. Use for splat shape, scene authoring, camera orbit, boss volume, arena staging and WebGL preview work.
---

# Pirstale Gaussian -kohtaukset

Ennen jokaista uutta kohtausta, areenaa tai bossimallia lue ja ymmärrä [terävän Gaussian-pikselikohtauksen resepti](../../../docs/splat-kohtauksen-resepti.md). Tunnista vertailukuva, valitse kullekin pinnalle splatin muoto, suunnittele peitto ja sovi itsesi kanssa kameran testikulmat ennen toteutusta. Kirjaa omistajan jälkikäteen hyväksymä ratkaisu reseptiin ja liitä mukaan käytetty esikatselu.

## Valitse käyttökohde

- Aloita dioraama tiedostosta `src/overlay/scenes/scenes.ts`. Rekisteröi tunnus, nimi ja oma rakennusfunktio. Tarkista tulos osoitteessa `/overlay/?preview=1&scene=tunnus`.
- Aloita raidiareena muodostelmasta `src/overlay/formation.ts`. Lue `docs/areenat-ja-bossit.md` ja vertaa `src/overlay/minotaur/MinotaurRaidPreview.tsx`-toteutukseen. Säilytä kaikki 12 ankkuria ja käytä pelin omia kortteja, hahmoja ja kuva-asetuksia.
- Aloita bossin korjaus rintaman, sivun ja takaviiston vertailulla. Erota vartalon poikkileikkaukset, selkälihakset, nivelten kiinnityskohdat ja animaatio. Esikatselun ja areenan pitää ladata sama hahmomalli.

## Rakenna pinnat

Lue ensin [terävän Gaussian-pikselikohtauksen resepti](../../../docs/splat-kohtauksen-resepti.md). Käytä sen mittoja lähtökohtina ja vertaa samaa kamerakuvaa Iki-Turson meripöytään. Hyväksy vasta, kun ohuet listat erottuvat pelikoossa ja pohjan reunat kestävät sivukatselun.

1. Aseta maailmakoordinaatit, pelitaso ja kameran rajaus. Tee paksu leikattu pohja ja ryhmitä korkea arkkitehtuuri kuvan taakse tai sivuille. Käytä siemenellistä satunnaisuutta.
2. Mallinna jokaiselle näkyvälle aiheelle todellinen kolmiulotteinen massa. Kokeile kuonoa, hartioita, holveja ja siltoja sivulta työn aikana. Näytteistä näkyvät reunat, katot ja selkäpuoli.
3. Käytä `Surface.dot`-näytteellä pinnan normaalia ja ohutta akselia normaalin suuntaan. Merkitse hakattu kivi, laatoitus, levypinnat ja sorkat kulmikkaiksi. Käytä pyöreää jalanjälkeä iholla, karvassa, lehdissä ja pienissä heijastuksissa. Säilytä muototieto mallin `shapes`-taulukossa. Näytteiden väli ja jalanjälki määrittävät, näkyykö reunoilta reikiä.
4. Tee liikkeet erikseen pinnanäytteistä. Päivitä sade ja pöly omassa kevyessä efektissään. Kohdista hyökkäyksen osumapiste, visuaalinen efekti ja HP-tapahtuma samalle aikaleimalle.
5. Niputa staattinen geometria mahdollisimman harvaan Gaussian-piirtoerään. Lataa testikohtaus reittikohtaisesti. Jaa värien säätö pelin `ArenaArtLayer`-tasojen kanssa varsinaisella raidireitillä.

## Tarkista ennen julkaisua

- Katso läheltä ja pelietäisyydeltä, etuviistosta, sivulta ja takaa. Varmista, että kaikki pinnat peittävät mallin ja säilyttävät muotonsa kameran liikkuessa.
- Testaa kortit ja HP-palkit 12 pelaajalla sekä reunimmaisiin pelaajiin osuvat liikkeet. Tarkista puhelimen rajaus ja vähennetty liike. Pidä uuden bossin pelitasapaino testin omassa reitissä ennen omistajan hyväksyntää.
- Rakenna GitHub Pagesin pohjapolulla `/pirstale/`. Tarkista, että WebGL piirtää Gaussian-erät ja testaa painikkeiden todellinen vaikutus selaimessa. Esitä hyväksyntään linkit ja käytä jokaisen materiaalin kohdalla oikeaa splat-muotoa.

Katso taustaksi [Make a scene](https://github.com/cobanov/pixelart-gaussiansplat/blob/main/docs/make-a-scene.md). Sovella ohjeen siemenellistä rakennusta, pintamuotoja ja vapaita yksityiskohtia Pirstaleen omalla Three.js-renderöinnillä.
