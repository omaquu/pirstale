# Pirstale – TODO & Kehityslista

## Valmiina nyt (v0.4.2)
- [x] Pelin brändäys **Pirstale** ja GitHub-repositorio (`omaquu/pirstale`)
- [x] Diagonaalinen 3/4-areenakuvakulma (Kortit alavasemmalla → Ukot keskellä → Projektiilit → Bossi yläoikealla)
- [x] SyntaxSplat-pohjainen SDF-leivonta (AO, pehmeät varjot, soihtuvalot) ja kahden passin pikselirenderöinti (`Luuvartija` + `Varjolukki` + modulaariset sankarit)
- [x] Pelaajien nimilaput jokaisen 3D-hahmon pään päällä areenalla ja korttipajan 3D-esikatselussa
- [x] Asteittainen pysyvä kortin kuluminen (rypistys, reunahakemat, noki, hiillosraot) + kortin repeäminen kuolemassa
- [x] Palvelimen ohjaama yhteinen kierros (`IDLE → PLAY_CARD → REVEAL_AND_BATTLE → REWARD`) ja kriittisillä nopeammin latautuva Ultimate (`+55%` crit / `+25%` normaali)
- [x] Korttipajan ase- ja varustekorttien 3D-parallaksi, hover-tilastovertailu ison kortin alapuolella sekä elävä 3D-hahmoesikatselu vieressä
- [x] Koko Patch `patch/pixel-effects` -kirjaston (**232 efektiä + 27 väripalettia**) tuonti projektiin (`vendor/pixelfx/fx/`), laiska ajonaikainen renderöijä (`src/overlay/PatchPixelFx.tsx`) ja täydellinen dokumentaatio ([docs/pixel-effects-catalog.md](docs/pixel-effects-catalog.md))
- [x] Ensimmäiset live-taisteluefektit (`PatchPixelFx`): perusiskut, kriittiset (`impacts/crit-hit`), parannukset (`holy/heal`), elementti-ultimatet (`fire/meteor`, `ice/frost-nova`, `lightning/lightning-strike`, `holy/holy-pillar`, `arcane/star-fall`), bossin vastaiskut (`melee/claw-swipe`, `nature/poison-cloud`), kuolemat (`spawn/dissolve-burn`, `explosions/plasma-explosion`) ja 232 efektin **Efektiselain** Testipöydässä

---

## Seuraavat toteutukset (TODO)

### 1. Uudet kyvyt (Skillejä) ja Patch Pixel Effects -efektikytkennät
Kaikki 232 efektiä ja 27 väripalettia löytyvät valmiina hakemistosta [docs/pixel-effects-catalog.md](docs/pixel-effects-catalog.md).
- [ ] **Aktiiviset luokkaskillit ja synergiat**
  - [ ] Lähitaistelija: pyörähdysisku (`melee/spin-slash`), raskas halkaisu (`melee/heavy-cleave`), kilpitorjunta (`impacts/shield-block` / `impacts/parry`)
  - [ ] Jousiampuja: ketjusalama (`lightning/chain-lightning`), kipinäkaari (`lightning/spark-arc`), myrskypilvi (`lightning/storm-cloud`)
  - [ ] Taikuri: tulipyörre (`fire/fire-tornado`), jääkeihäs (`ice/ice-lance`), lumimyrsky (`ice/blizzard-vortex`), varjokehä (`shadow/black-hole`), aikapysäytys (`arcane/time-stop`)
  - [ ] Parantaja: alueparannus (`holy/heal-aoe`), pyhä kilpi (`holy/divine-shield`), siunaus (`holy/blessing`), herätys (`holy/resurrection`)
- [ ] **Tilavaikutukset (Status Effects) vuoropohjaiseen taisteluun**
  - [ ] Poltto (`status/burning`) – vahinkoa joka vuoron alussa
  - [ ] Myrkytys (`status/poisoned` + `nature/toxic-puddle`) – erityisesti Varjolukin erikoisisku
  - [ ] Jäätyminen / hidastus (`status/frozen` / `ice/freeze` / `status/slowed`)
  - [ ] Kirous / elämänriisto (`status/cursed`, `shadow/life-steal`, `shadow/soul-drain`)
  - [ ] Raivo / kiire (`status/rage`, `status/haste`) – nopeuttaa vuoroja ja nostaa kriittistä
- [ ] **Bossien erikoisliikkeet ja vaiheet (Boss Phases)**
  - [ ] Luuvartija: maanjäristysisku (`impacts/ground-slam`), luukalloparvi (`shadow/necro-skulls`), jäinen henkäys (`ice/frost-breath`)
  - [ ] Varjolukki: myrkkypilvi (`nature/poison-cloud`), varjoköynnökset (`shadow/shadow-tendrils`), tarttuvat kädet (`shadow/grasping-hands`)
  - [ ] Lisää uusia SyntaxSplat-bosseja (esim. Liekkidemooni / Auringonvartija / Jääjättiläinen) omilla `weather/*`-taustaefekteillä
- [ ] **Pakan avaus-, sisääntulo- ja areenaefektit**
  - [ ] Hahmojen ilmestyminen kierrokselle (`spawn/spawn-portal`, `arcane/blink-in`, `spawn/summon-rise`)
  - [ ] Legendaarisen / Uniikin pakan räjähdys (`explosions/firework-burst`, `pickups/treasure-glow` / `ui/*`)
  - [ ] Koko ruudun kriittinen impact-frame (`impacts/impact-frame`) tai bossin loppuliike

### 2. Twitch-integraatio ja yhteisöominaisuudet
- [ ] Twitch Extension -tunnistus (JWT) ja kokoelman sitominen pysyvään Twitch-käyttäjätunnisteeseen
- [ ] Oikea katseluajan / streakien seuranta ja automaattiset hahmopakat
- [ ] Chat-komennot ja chat-arvonnat (esim. `!join`, `!raid`, harvinaisten droppien ilmoitukset)
- [ ] Varustekopioiden pysyvä tallennus palvelimelle selainmuistin (`localStorage`) sijaan
- [ ] OBS-näkymän ääniefektit (valinnainen mykistettävä raita)
