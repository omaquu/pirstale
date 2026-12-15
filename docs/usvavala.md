# Usvavala · 12 hahmokorttia

[Koepakka ja kuvagalleria](http://127.0.0.1:5173/overlay/?preview=1&mode=usvavala) · [Peliwiki](http://127.0.0.1:5173/play/#wiki/pakka/usvavala) · [Halla](http://127.0.0.1:5173/play/#wiki/kortti/hero%3AHalla)

Galleria ei lue profiilia, kuluta pakkoja eikä talleta palkintoja. Korttipajassa tavallinen avaus käyttää palvelimen `character`-toimintoa ja avauskuittia. Saat yhden hahmon ja saatavuuden mukaan kaksi eri varustetta. Hallinnassa sarjan voi ottaa käyttöön kauden jakopoolissa; aiempia kausivalintoja ei muuteta. Classic voi valita sarjan muiden aktiivisten teemojen tavoin.

## Painokset ja perusnostot

| Harvinaisuus | Hahmot | Osuus hahmonostoista | Syvyyskartta |
|---|---|---:|---|
| Common | Sumu, Vaski, Kajo, Sara, Luoto | 76 % | Ei |
| Rare | Sointu, Rauta, Naava | 15 % | Kyllä |
| Epic | Pihka, Kaiku | 7 % | Kyllä |
| Legendary | Otava | 1,75 % | Kyllä |
| Unique | Halla | 0,25 % | Kyllä |

Harvinaisuus on osa hahmon tunnistetta. Tässä sarjassa ei ole Uncommon-painoksia. Vanhasta jakaumasta niiden paino siirtyy Commonille. Jokaisen luokan paino jaetaan sen hahmoille tasan ennen harvinaisuuslöytöä ja ylläpidon muutoksia. Yksi Unique tarkoittaa yhtä erilaista Unique-hahmoa sarjassa, ei palvelimen laajuista yhden kappaleen omistusrajaa. Vanhojen sarjojen versioita ja pelaajien kokoelmia ei muuteta.

[Tietueet](../src/cards/usvavala.mjs) määrittelevät nimen, painoksen, tarinan, roolitaipumuksen sekä Epic–Unique-hahmojen ultimatet. Suonhenki käyttää varjoloitsun, Ukkoslintu salaman, Lehdon vala ryhmäparannuksen ja Kaamoskehä jääiskun pelimekaniikkaa. Varustettu ase määrää edelleen varsinaisen taisteluroolin. Gallerian kortit näyttävät aseettoman perusversion ennen satunnaisia etu- ja jälkiliitteitä.

## Kuvitus

[Aiheet ja tarkisteet](usvavala-art.json). Uusi ulkoasu **Revontulten valtiattaret**: 12 aikuista naissankaria, yksilölliset ilmeet, sommitelmat ja tunnusesineet. ChatGPT ImageGen / OpenAI Codex maalasi ensin Hallan. Hänen kuvaansa käytettiin muiden kuvitusten tyyliviitteenä ja pakkauksen aiheena. Pakkauksen värit ja kultakoristelu jatkuvat kahden korpin korttiselässä. Kehys, korttinumero, tekstit ja tilastot piirretään pelissä, vain pussin nimi on osa painokuvaa. PNG:t: `../Raidistudio-esikatselu/Usvavala-Yonvala/ImageGen`. Pelin kuvaikkuna on 466 × 304, värikartta 932 × 608 WebP. Pussi 532 × 780, kääntöpuoli 768 × 1080. Pelissä ei tehdä generointikutsuja.

Uudelleenlaskenta Comfyn CUDA-Pythonilla projektin juuresta (älä peri muun tulkin PYTHONPATH-muuttujaa):

```bash
python -B scripts/prepare-series-depth.py public/cards/nyx/usvavala --ids halla otava kaiku pihka naava rauta sointu --overwrite
```

Skriptin `--packages` ja `--weights` vaihtavat paikallisen DA3-asennuksen ja painojen polun. Yksittäistä kuvaa vaihdettaessa päivitä myös kuvan tarkiste.

Rare–Unique-korttien harmaasävy-PNG:t syntyivät paikallisesti AI PBR Creatorin DA3MONO-LARGE-mallilla (`depthanythingv3large.safetensors`), Comfyn CUDA-ympäristössä. Syöte on lopullinen värikuva, ei uudelleen rajattu alkuperäinen. Käänteinen syvyys normalisoidaan 0,5–99,5 prosentin kvantiileista; valkoinen on lähellä, musta kaukana. Kartat: `public/cards/nyx/usvavala/depth/`.

[SeriesArt](../src/viewer/SeriesArt.tsx) käyttää varustekorttien yhteistä GPU-piirtoa. Osoittimen liike siirtää kuvapisteitä syvyyden mukaan, mutta reunat, tekstit ja kehys eivät vääristy. Osoittimen poistuessa kuva palautuu lepoasentoon. Vähennetty liike sekä puuttuva WebGL 2 käyttävät tavallista kuvaa. Uuden painoksen tarkistuksessa kokeile myös hahmon hakua Peliwikissä, pakka–kortti–pakka-linkkejä sekä katkenneen avauksen uudelleenyritystä.