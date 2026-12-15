# Pelaajaefektit – Rust Lab ja Pirstalen 3D-geometria

[Avaa Varjolukin testipöytä](http://127.0.0.1:5173/overlay/?preview=1&boss=spider&hud=1). Uusi piirto on selaimessa oletus. [Vertaa vanhaan versioon](http://127.0.0.1:5173/overlay/?preview=1&boss=spider&hud=1&playerFx=0) lisäämällä `playerFx=0` ja lataamalla sivu uudelleen. `playerFx=1` toimii yhä. Valinta ei muuta Dev-asetuksia. Arkistoitu Iki-Turson erillinen HTML-näkymä ei käytä Reactin efektejä.

1. **Liekit & Tulipallo**: seuraa korttia sen noustessa. Liekkien vaaleat ytimet, punaiset kärjet ja hiillos kulkevat kortin omassa koordinaatistossa. Latauksen päättyessä liekit vaihtuvat lentävään tulipalloon ja osumarenkaaseen.
2. **Ultimate**: Lilithin tumma kehä häipyy purkauksen alkaessa. **Testiraidi (12 pelaajaa)** näyttää lisäksi eri aseluokkia ja latauskehiä. [Korttipajassa](http://127.0.0.1:5173/korttipaja/?playerFx=1) voi tarkistaa otteen ja ammuksen suunnan eri kulmista.
3. **Aarrearkku (Luutti)**: kultakolikoilla on lyhyt valokeila, pakalla pidempi keila ja kruunu. Sankaripakan sävy on turkoosi, varustepakan kullanvärinen. Seuraa tansseja ja viimeisen pakan laskeutumista ennen tulosruutua.
4. Toista selaimen vähennetyllä liikkeellä. Uudet efektit näyttävät kiinteän tunnistekuvan oikean tapahtumaikkunan ajan. Tanssin lisäliike jää pois. Jo käytössä olevat pakan lennot, korttien käännöt ja käyttöliittymä eivät kuulu muutokseen.

## Lähde ja rajat

Pohja on [omaquu/rustlab, 87ede4ee19c52bc41bd80ef0ffe1dff2d383757a](https://github.com/omaquu/rustlab/tree/87ede4ee19c52bc41bd80ef0ffe1dff2d383757a/sfxlab). Tarkistetussa versiossa `sfxlab/effects/` sisältää 717 WGSL-efektiä. Pirstalen `src/overlay/playerFx/bake-rustlab.mjs` renderöi niistä 36 suoraan alkuperäisistä `effects/<tunnus>/effect.wgsl`-tiedostoista. Yhteiset funktiot ja kamera ovat tiedostoista `src/{common,light,screen}.wgsl`, kohinageneraattori on sovitettu tiedostosta `src/render.rs`. Studion tausta ja yhteinen lattia poistetaan ja valotus, rajaus ja aikaväli säädetään peliin. Lähderepon ohjelmia tai skriptejä ei tarvita.

**MIT, Copyright (c) 2026 octopus7.** [Alkuperäinen lisenssi](https://github.com/omaquu/rustlab/blob/87ede4ee19c52bc41bd80ef0ffe1dff2d383757a/LICENSE) on mukana [tekstinä](../src/overlay/playerFx/rustlab.LICENSE.txt) ja julkaistavan `rustlab.webp`-tiedoston `LICN`-lohkossa. Älä hävitä ilmoitusta kuvan jälkikäsittelyssä.

Kyseessä on esirenderöity sovitus, ei Rustin tai WebGPU:n ajo pelissä. WebGL piirtää kameraan kääntyvät kuvasarjat maailman koordinaatteihin ja sekoittaa kaksi peräkkäistä ruutua. Kuvan sisäinen perspektiivi ja valaistus eivät vaihdu kameran mukana. Pirstalen oma `Brush` piirtää edelleen oikeat liikeradat, aseiden siluetit, osumamerkit, Aamukehän, torjunnan ja väistön. Se toimii myös kuvan latautuessa tai latauksen epäonnistuessa. Ruudut on valittu teeman perusteella, ei oletettu Rust Labin ja Pirstalen taitonimiä samoiksi.

## Mitä kullakin vuorolla näkyy?

`catalog.ts` yhdistää pelin `skillEffects.ts`-, `heroes.mjs`- ja `usvavala.mjs`-tiedot kuvasarjoihin. Nimet taulukossa ovat Rust Labin hakemistoja.

| Pirstale | Rust Lab / Pirstalen oma osa |
| --- | --- |
| Aseeton, sirppi, miekka, kilpi, kolmikärki | `airburst` ja mustat iskuviivat, `thunderclaw`, `wind-shear`, `amber-aegis` ja paineaalto, `geyser` ja kolme kärkeä |
| Jousi, reliikki | `jetstream` seuraa salama- tai kaksoisnuolta. `dawn-cross` valaisee käden mukana kulkevan kultavalkoisen säteen päätepistettä. |
| Sauva | `fireball` + `flashover`, `glacial-spire`, `splash-crown`, `ball-lightning` tai `shroud-knot` elementin mukaan |
| Kritti, parannus, Tähtinova, Aamukehä | `catalyst-flare`, `lifeline`, `kilonova` vain `attack.nova`-osumalla, jatkuva kultainen suojakehä elossa olevan hahmon jaloissa |
| Selia, Lilith | `singularity` tai `eclipse`, sitten `kilonova` + `arc-burst` |
| Nyx, Vesper | `comet-barrage` + `pillar-of-dawn`, `hailstorm` + `frost-nova` |
| Iris, Mira | `thunderhead` + `thunder-sigil`, `cinder-shower` + `flashover` ja putoava meteori |
| Lyra, Kira | `lions-courage` + `royal-fanfare`, `coin-cascade` + `sanctum-dome` |
| Selene, Astra | `rime-crest` + `sanctum-dome`, `renewal-nova` + `pillar-of-dawn` sekä kohdekohtaiset parannukset |
| Usvavala | Pihkan Suonhenki `miasma`, Kaiun Ukkoslintu `thunderbird`, Otavan Lehdon vala `renewal`, Hallan Kaamoskehä `aurora`. Jatkovaiheet tulevat vastaavasti Selian, Iriksen, Astran ja Vesperin malleista. Muilla kahdeksalla ei ole omaa ultimatea; ne käyttävät varusteiden taitoja. |

## Raidin kytkentä ja ajoitus

`SplatFxList` jättää bossien samannimiset iskut ja saaliin vanhaan piirtimeen. `round.timeline`-silmukassa `fxStart = liveFx.length` talletetaan ennen kunkin tapahtuman käsittelyä. Lopussa `stampPlayerFx(liveFx, fxStart, ev.kind, perfAt, ev.slotId, slotState.get(ev.slotId ?? '')?.draft.hero?.name, ev.nova)` merkitsee vain lisätyt pelaajaefektit. Molempien esi- ja yhdistelmälistojen on säilytettävä 32 viimeistä efektiä: 12 parannusta ja ultin kaksi osaa eivät mahdu vanhoihin 10 ja 8 paikan rajoihin. Palvelimen tapahtumia, vahinkoa tai palkintoja ei muuteta.

`attack` vapauttaa ammuksen 580 ms kohdalla ja se saapuu `bossHitAt`-hetkeen 960 ms kohdalla. `sourceSlot` määrää lähtöpisteen; valonsäde seuraa asetta. `-crit` ja `-boom` alkavat omissa ikkunoissaan (+1050 ja +1220 ms). Varjoloitsun jälkivaiheet `-ult-boom1/2` alkavat +760 ms. `heal` ja `buff_ultimate` piirtävät palautuksen vastaanottajalle (`-heal` ja `-aheal-<targetId>`), eivät heittäjälle. Ilman aikaleimaa käytetään etäiskuilla hahmon `attackAt + releaseMs`-hetkeä tai ensimmäistä näyttöä. Yksittäinen paikallinen kokeilupainike ilman heittäjän nimeä käyttää pohjahahmon kuvasarjaa, eikä siitä voi päätellä myöhään liittyneen tarkkaa välikuvaa.

`InkActors` piirtää saaliin ja torjunnat samaan erään. `cheerAt`, `lootWon` ja `goldAt` ohjaavat keiloja. Pelkkä kolikko näkyy 1,15 s ja pakka 2,25 s; sen jälkeen pakansaajalle jää pieni kehä. `PlayerGaussian` lisää neljä paikan tunnisteella valittua liikerataa nykyiseen vuoroaskeltanssiin. Sama muunnos siirtyy jokaiselle nivelelle ennen varjon päivitystä. Kaatunut ei tanssi.

## Uudelleenluonti ja tarkistus

`rustlab.webp` on 2304 × 2304 pikseliä. Jokaisessa 6 × 6 ruudukon lohkossa on 16 erilaista 96 × 96 ruutua. Kuvalla on musta valomaski, josta shader laskee läpinäkyvyyden. Atlas käyttää yhtä WebGL-piirtoerää, `Brush` toista (32 × 320 kolmiota). Puolustus ja saalis jakavat erän (12 × 300), aktiivisella kortilla on oma erä. Tyhjät erät piilotetaan. Tekstuuri ja puskurit vapautetaan poistuttaessa.

Kuvaa ei tarvitse rakentaa normaalissa käännöksessä. Uusinta: käytä erillistä työhakemistoa, jossa on `playwright-core` (testattu 1.66.0), Node 24, asennettu Chrome ja WebGPU. Anna argumentiksi yllä mainitun version paikallinen juurihakemisto, jossa ovat `LICENSE` ja `sfxlab/`. Komento kirjoittaa kuvan ja lisenssin skriptin viereen:

```sh
node <pirstale>/src/overlay/playerFx/bake-rustlab.mjs <rustlab>
```

Aja pelin juuressa `node --test server/player-vfx*.test.mjs server/player-weapon.test.mjs server/raid-results.test.mjs` sekä `npx tsc --noEmit`. Tarkista 12 hengen parannus, kaksoisisku, väistö ja selaimen vähennetty liike. Esikatselu tai selaimeen syötetty eristetty testikierros ei mittaa OBS:n videokoostamista; tarkista se erikseen ennen julkaisua.
