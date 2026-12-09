# Uuden raidibossin rakentaminen ja integrointi Pirstaleeseen

Tämä ohje on täydellinen suunnittelu- ja toteutusresepti uuden Pirstale-raidibossin ja sen 3D-areenan tekemiseen alusta loppuun. Kun agentti noudattaa tätä ohjetta kohta kohdalta, uusi raidibossi, pelipöytä, cinematicit, hyökkäykset, sääilmiöt, palkintoarkku, valaistussäädöt ja testipöytä syntyvät kerralla oikein.

Ensimmäinen toimitus on aina **pelin oma esikatselu- ja testipöytä** (`/overlay/?preview=1&boss=<tunnus>`), jossa bossi näkyy oikeiden pelikorttien, 3D-sankarien ja varusteiden kanssa. Bossia **ei lisätä** `officialRaidBosses`-kiertoon ennen käyttäjän hyväksyntää.

---

## 1. Perustiedot, esitutkimus ja suunnittelu

Ennen koodaamista lue [AGENTS.md](../AGENTS.md), [bossit ja korttiareenat](areenat-ja-bossit.md) ja [Gaussian-kohtauksen resepti](splat-kohtauksen-resepti.md), ja määrittele uudelle bossille:

1. **Pysyvä tunnus, nimi ja elementti** (esim. `sandworm` / `Hiekkamato`, heikkoudet `+30 %`, vastustukset `-40 %`).
2. **Referenssi- ja mallisuunnitelma**:
   - Jos pohjalla on referenssikuva tai itsenäinen HTML-diorama, poimi siitä tarkka siluetti, väripaletti, materiaalit ja mittasuhteet.
   - **360° umpinaisuus:** Koska kameraa voi pyörittää hiirellä ympäri pöydän, bossin mallin on oltava täysin umpinainen myös sivuilta ja takaa (ei onttoja aukkoja tai puuttuvia takaseiniä — lisää tarvittaessa sisäinen tumma ydinrunko splattien alle).
   - **Artikuloidut ryhmät (GPU-matriisit):** Jaa bossi liikkuviin alaryhmiin (esim. alarunko, ylävartalo, pää, suu/leuat/aseet/renkaat/drooni) `MAX_GROUPS`-taulukkoon, jotta liikkeet, hengitys, iskut ja kuolema animoituvat sulavasti ja kevyesti 60 FPS:llä.
   - **Suorituskykyraja:** Pidä Gaussian splat -määrä kohtuullisena (~10 000–22 000 splattia yhteensä areenalle ja bossille) nopean käynnistyksen ja sulavan OBS-renderöinnin takaamiseksi.

---

## 2. Pelipöydän geometria, 12 pelaajan kaari ja HP-mittari

Kaikkien Pirstaleen raidipöytien tulee noudattaa samaa tunnistettavaa **Varjolukki-muotoista ovaalia pelipöytää** (`seaRadii = [3.7238, 4.6764]`, reunakorkeus ~`0.65`, kerrostettu tai teemallinen reuna).

| Elementti | Vaatimus ja Pirstaleen valmis ratkaisu |
| --- | --- |
| **Ovaali pelipöytä** | Käytä säteitä `TABLE_RX = seaRadii[0]` (`3.7238`) ja `TABLE_RZ = seaRadii[1]` (`4.6764`) tiedostosta [SeaFloatMotion.tsx](../src/overlay/ikiTurso/SeaFloatMotion.tsx). |
| **Tasainen etuala korteille ja sankareille** | Tasoita areenan etuosa (`z > 0.15`) selvästi alle korttikorkeuden (`y < 0.030`), jotta kaikki **12 pelikorttia** (`y = 0.036`) ja **12 3D-sankaria** (`y = 0.03`) seisovat puhtaasti pinnalla ilman leikkaamista maastoon. |
| **Bossin sijainti** | Aseta bossi pöydän takaosaan (`z ≈ -1.65 .. -2.10`), jotta pelaajahahmojen ja bossin väliin jää selkeä tila hyökkäysanimaatioille ja HP-mittarille. |
| **12 pelaajan kaari** | Käytä `slotIndexFor(index, count)`, `tableSlotTransform(slotIndex)`, `cardTransform(index, count)` ja `actorTransform(index, count)` tiedostosta [formation.ts](../src/overlay/formation.ts). Lisää bossin tähtäyspiste `bossTargetPos(bossId)`-funktioon. |
| **Bossin HP-mittari (`BossFloorGauge`)** | Sijoita [BossFloorGauge.tsx](../src/overlay/BossFloorGauge.tsx):ssä pöydän keskelle **bossin ja pelaajarivin väliin** (`z ≈ -0.52 .. +0.12`), selkeästi maaston pinnan yläpuolelle (`y = maastonKorkeus + 0.035..0.085`, `renderOrder={11}`), jotta nimi, HP, vastustukset ja heikkoudet näkyvät kirkkaasti eivätkä uppoa lattiasplatteihin. Lisää bossin väriteema [raidGaugePaint.ts](../src/overlay/raidGaugePaint.ts)-tiedostoon. |
| **Varjot (Shadow Proxy)** | Rakenna bossille näkymätön `castShadow`-proksymesh (`MeshBasicMaterial({ colorWrite: false, depthWrite: false })`), joka seuraa bossin liikettä, ja ovaali `ShadowMaterial`-varjovastaanotin (`receiveShadow`, `renderOrder={2}`) pöydän pinnalle. |
| **Kameran kääntö & zoom** | Lisää uusi bossi `useSpiderOrbit((spider \|\| kitt \|\| sandworm \|\| uusi) && previewFrame)`-ehtoon [RaidScene.tsx](../src/overlay/RaidScene.tsx):ssä, jotta hiirellä kääntö ja hiiren rullazoom toimivat saumattomasti. |

### Kriittiset renderöintikerrokset (`ArenaArtLayer` & WebGL 2)

- Jaa kohde aina pelin omiin kerroksiin:
  - Areena / maasto / rekvisiitta: `<ArenaArtLayer kind="table" renderOrder={1}>`
  - Bossi: `<ArenaArtLayer kind="boss" renderOrder={4}>`
  - 3D-pelaajahahmot: `RaidScene`:n oma `<ArenaArtLayer kind="actors" renderOrder={4}>`
  - Pelikortit: `RaidScene`:n oma `RaidCardLayer` (korttiteksti pysyy aina terävänä ditheristä riippumatta).
  - **Läpinäkyvät efektit (savu, hiekkapilvet, paineaallot, sade, kipinät):** Aseta AINA `renderOrder >= 8` ja `depthWrite={false}`, jotta ne piirtyvät varmasti `ArenaArtLayer`-tasojen päälle eivätkä jää näkymättömiin!
- **Instanced Gaussian Splat `uBuffer`:** Päivitä splat-materiaalin `uBuffer`-uniformi aina `mesh.onBeforeRender`-kutsussa käyttäen `renderer.getCurrentViewport(vp)`, jotta offscreen pixel-art -puskurin resoluutio on aina täsmälleen oikea!

---

## 3. Valaistus ja pöydän sivuvalojen säätö (`DevRenderPanel`)

Jokaisessa areenassa tulee olla sekä **yleisvalaistus** että **teemaan sopivat sivuvalot** pöydän reunoilla (esim. katuvalot, tulimaljat, poijuvalot, kristallilyhdyt tai jääsoihdut `seaBuoyPositions`-paikoilla tai reunoilla):

1. Kytke splat-shaderin päävalo (`uKeyDir`, `uLightLevels`: `keyIntensity`, `ambientFill`, `rimIntensity`), `uShapeMode` ja `uTime` suoraan `getDevRenderSettings()`-asetuksiin [devRenderSettings.ts](../src/overlay/devRenderSettings.ts).
2. **Sivuvalojen kirkkauden säätö:** Kytke `cfg.streetLights` (`0..2`, oletus `1.0`) areenan sivuvalojen paikallisvaloihin (`uLocalColor` / `pointLight` / liekki- tai lamppuhehku). [DevRenderPanel.tsx](../src/overlay/DevRenderPanel.tsx) näyttää sivuvaloliukusäätimen (`Sivuvalot` / `Katuvalot`) kaikille kustomoiduille areenoille, kun `arena={true}` välitetään [main.tsx](../src/main.tsx):stä.
3. Aseta [RaidScene.tsx](../src/overlay/RaidScene.tsx):ssä areenan teemaan sopivat `ambientLight`- ja `directionalLight`-värit, jotta myös 3D-sankarit ja palkintoarkku sulautuvat luonnollisesti areenan värimaailmaan.

---

## 4. Cinematicit: sisääntulo, taistelukamera ja kuolema

Hyvä raidibossi tuntuu elävältä kokonaisuudelta ennen taistelua, taistelun aikana ja kukistuessaan. Kytke kaikki cinematicit sekä 3D-areenaan että [RaidScene.tsx](../src/overlay/RaidScene.tsx):n `StageCamera`-ohjaukseen (kunnioittaen `reducedMotion`- ja `cfg.cinematicCamera`-asetuksia):

### A. Sisääntulo-cinematic (`intro`, 4–7 s)
- Rakenna dramaattinen, bossin teemaan sopiva saapuminen tyhjyydestä tai ympäristöstä:
  - *Esim. Hiekkamato:* Maa tärisee ja hiekkapilvet vyöryvät → mato syöksyy korkealle taivaalle hiekkaa suupielistä valuen → laskeutuu taisteluasentoon hiekkavyöryjen levitessä koko areenalle.
  - *Esim. K.I.T.T.:* Ajaa valkoisesta tien usvasta areenalle, jarruttaa paikalleen ja tekee savuavan Turbo Boostin takarenkaista.
  - *Esim. Varjolukki:* Laskeutuu katosta seittilankaa pitkin maata tärisyttäen.
- Toista `intro` automaattisesti, kun esikatselu avataan tai uusi kierros alkaa (`PLAY_CARD`), sekä testipöydän omasta **Intro**-napista.

### B. Kuolema-cinematic (`defeatedAt`, yksilöllinen jokaiselle bossille!)
- **Jokaisella bossilla tulee olla omanlaisensa kuolintapa**, ei pelkkä geneerinen häviäminen:
  - *Räjähdys & palamaan jäävä hylky* (K.I.T.T.: räjähtää, kappaleet laskeutuvat maahan eivätkä leiju ilmassa, auto jää savuten palamaan).
  - *Kaatuminen taaksepäin & imeytyminen maan/hiekan sisään* (Hiekkamato: kallistuu taaksepäin tuskassa ja imeytyy vajoavan kraatterin kautta maan alle).
  - *Vajoaminen syvyyksiin / hajoaminen kappaleiksi* (Iki-Turso, Varjolukki).
- Lisää bossi `StageCamera`:n `deathShot`-haaraan, jotta kamera reagoi kuolemaan tärinällä ja seuraa sulavasti bossin kukistumisesta palkintoarkun ilmestymiseen.

### C. Palkintoarkku (Aina pelin virallinen arkku, teemaan sopiva saapuminen!)
- **Arkku-malli:** Käytä AINA Pirstaleen yhteistä puu-kulta-arkkua `<IkiTreasureChest position={[0, -1.132 * chestScale, -0.18 * chestScale]} scale={chestScale} lidAngle={() => lidAngle.current} />` tiedostosta [IkiReferenceEffects.tsx](../src/overlay/ikiTurso/IkiReferenceEffects.tsx) (huomaa tarkka `-1.132 * chestScale` -pystykompensaatio kuten Varjolukilla, jotta arkun pohja lepää tiukasti maassa eikä leiju ilmassa!). Lisää arkun sisälle myös `castShadow`-proksylaatikko varjoa varten.
- **Vaihtelevat saapumistavat bossin mukaan:**
  1. **Putoaa taivaalta / katosta** (esim. [SpiderCinematic.tsx](../src/overlay/scenes/SpiderCinematic.tsx)).
  2. **Lentää ulos bossista ja laskeutuu romun / alustan päälle** (esim. [KittTreasureDrop.tsx](../src/overlay/kitt/KittTreasureDrop.tsx) konepellille).
  3. **Nousee suoraan maan, hiekan tai veden alta** (esim. [SandwormTreasureDrop.tsx](../src/overlay/sandworm/SandwormTreasureDrop.tsx) hiekkakraatterista).
- **Aikajanasynkronointi:**
  - Kannen täytyy aueta **ennen** kuin pakat ja kolikot lähtevät lentoon.
  - Kirjaa täsmällinen avautumishetki (`deathAt + <openEndMs>`) [raidResults.mjs](../src/cards/raidResults.mjs)-tiedoston `lootFlightStart`-funktioon ja lisää bossi `spiderGoldFlights`-ehtoon!
  - Välitä arkun tarkka `lootOrigin` (`[x, y, z]`) `<FlyingLootPacks>`- ja `<FlyingGoldCoins>`-komponenteille [RaidScene.tsx](../src/overlay/RaidScene.tsx):ssä.

---

## 5. Hyökkäykset (3–6 erilaista liikettä) ja taistelun aikajana

Suunnittele jokaiselle bossille **3–6 selkeästi erottuvaa hyökkäystä**, jotka yhdistävät näyttävän 3D-animaation, efektit ja aidon pelimekaniikan:

- **Hyvä hyökkäysvalikoima sisältää tyypillisesti:**
  1. **Raskas lähilyönti / tank-isku** (1 kohde, tankin `taunt`/kilpi toimii, esim. *Vatsaisku*, *Myrkkypurema*).
  2. **Monikohteinen vierekkäisisku (2–4 kohdetta)** (esim. *Kaksoisrynnäkkö* 2 hahmoon, *Ilmasyöksy* 4 hahmoon kaatumisella).
  3. **Debuff- / kontrolli-isku** (tainnutus, kaatuminen, sokeutus/huti-%, poltto, myrkky tai kierroksen vahinkoheikennys kuten *EMP -15 %*).
  4. **Koko ryhmän AoE tai moniaaltoinen isku** (esim. *Maanjäristys 3× AoE*, *Suditus-pyörähdys*, *Seittisade*).

### Synkronointi koodissa

| Tiedosto | Mitä tehdään |
| --- | --- |
| `src/cards/<bossi>Combat.mjs` | Yksi yhteinen lähde hyökkäyslistalle (`<bossi>Moves`), kestoille (`durationMs`), osuma-ajoille (`impactMs` tai `impactTimesMs` moniaaltoisille iskuille), huudoille (`shout`), perusvahingoille ja kohdevalinnalle. |
| [src/cards/raidBosses.mjs](../src/cards/raidBosses.mjs) | Lisää bossi `raidBosses`-olioon (`baseline5Hp`, `resistances`, `weaknesses`, drop-kertoimet, `goldReward: 1`). **Älä** lisää `officialRaidBosses`-olioon ennen hyväksyntää! |
| [src/cards/card.ts](../src/cards/card.ts) | Lisää tunnus `BossKind`-tyyppiin sekä `<bossi>_move` / `<bossi>_hit` ja tarvittavat kentät `BattleEvent`-tyyppiin. |
| [server/workshop-core.mjs](../server/workshop-core.mjs) | Kytke bossin hyökkäysvuorot `resolveBattle`-funktioon (1–12p progressiivinen skaalaus, lisähyökkäystodennäköisyys, tankkaus, kilvet, väistö, debuffit, `card_down`). Lisää bossi aikajanan lajitteluun (`timeline.sort`). |
| [src/overlay/RaidScene.tsx](../src/overlay/RaidScene.tsx) & [src/main.tsx](../src/main.tsx) | Toista sama aikajana 3D-areenalle (`lazy()`-lataus), kytke `StageCamera`-seuranta jokaiseen liikkeeseen ja näytä osumatekstit, tilavaikutukset ja tärinä täsmälleen `impactMs`-hetkellä. |
| Muut `BossKind`-taulukot | Päivitä [formation.ts](../src/overlay/formation.ts), [BossFloorGauge.tsx](../src/overlay/BossFloorGauge.tsx), [raidGaugePaint.ts](../src/overlay/raidGaugePaint.ts), [InkActors.tsx](../src/overlay/InkActors.tsx), [RitualTable.tsx](../src/overlay/RitualTable.tsx) ja [WikiGuide.tsx](../src/player/WikiGuide.tsx), jotta `tsc --noEmit` menee virheettä läpi. |

---

## 6. Areenakohtaiset sääilmiöt (Ympäristöefektit) & Admin-säädöt

Eri raidialueilla voi olla oma teemaan sopiva **sääilmiönsä** — esimerkiksi:
- **🌧 Vesisade** (Meripöytä, Seittiluola, Neon): esim. bossin vahinko `+30 %`, saalis & kulta `+30 %`.
- **🌪 Hiekkamyrsky** (Aavikkodyynit / Hiekkamato): esim. pelaajien huti-mahdollisuus `+20 %`, saalis & kulta `+30 %`.
- **⚡ Salamointi / Myrsky** (tulevat areenat): esim. satunnainen salamanisku tai kriittinen bonus + saalisbonus.
- **❄ Lumimyrsky** (tulevat jääareenat): esim. jäätymis- tai hidastusvaikutus + saalisbonus.

### Toteutussäännöt sääilmiöille
1. **Keskitetty logiikka:** Lisää uusi säätyyppi tiedostoon [src/cards/raidWeather.mjs](../src/cards/raidWeather.mjs) (`weatherEffectIds`, `defaultWeatherRules`, `weatherKindForBoss`, `weatherDescription`) ja `RaidRound['weather']`-tyyppiin [card.ts](../src/cards/card.ts):ssä.
2. **Admin-säädettävyys (`Sääilmiöt`):** Lisää uusi sääilmiö [BossRotation.tsx](../src/admin/BossRotation.tsx):n **Sääilmiöt (Ympäristöefektit)** -kortteihin, jotta ylläpitäjä voi säätää season-kohtaisesti:
   - esiintymistodennäköisyyden (`chance` %),
   - debuffit (esim. pelaajien `missChance` %, bossin `bossDamageBonus` %),
   - palkintobuffin (`dropBonus` % lisäpakoille ja kullalle).
3. **Visuaalinen rajaus pelipöydän sisälle (TÄRKEÄ!):**
   - Sääefektien (hiekkapilvet, lumipyry, myrskysumu) tulee pysyä **tiukasti ovaalin pelipöydän sisällä** (`nr = Math.hypot(x / (TABLE_RX * 0.84), z / (TABLE_RZ * 0.84))`, reunahäivytys `1 - smoothstep(0.60, 0.88, nr)`), jottei OBS-läpinäkyvällä taustalla näy pöydän ulkopuolelle leijuvia pilvilaatikoita.
   - Animoi pilviä elävästi (heiluva aaltoliike, kevyt kiertokulma ja sykkivä pehmeä pilvitekstuuri).
4. **Esikatselun kytkin:** Lisää Testipöytään kytkin (esim. `🌪 Hiekkamyrsky: PÄÄLLÄ / POIS`), jolla käyttäjä voi testata sääilmiön visuaalisesti ja käynnistää testiraidin sääilmiö päällä.

---

## 7. Testipöytä, automatisoidut testit ja verifiointi

### Testipöydän pakolliset kontrollit (`?preview=1&boss=<tunnus>`)
- Pelaajamäärän valitsin: **1 pel. / 5 pel. / 12 pel.**
- Painike **jokaiselle liikkeelle** (Intro + kaikki 3–6 hyökkäystä)
- Sääilmiön testikytkin (jos areenalla on oma sääilmiö)
- **Testiraidi (1 pel.)**, **Testiraidi (5 pel.)**, **Testiraidi (12 pel.)**
- **Voitto + Arkku**, **Tappio-testi** ja **Bossin kuolema & arkku**
- **Palauta pöytä** -nappi

### Automatisoidut testit (`server/<bossi>-raid.test.mjs`)
Kirjoita Node-testi, joka varmistaa:
1. Bossi löytyy `isRaidBoss`-tarkistuksesta mutta **ei** vielä `isOfficialRaidBoss`-kierrosta ennen hyväksyntää.
2. Jokainen 3–6 hyökkäyksestä laukaisee oikean kohdemäärän, ajoituksen (`impactMs`/`impactTimesMs`) ja tilavaikutukset.
3. Areenan sääilmiö (esim. hiekkamyrsky) vaikuttaa taisteluun ja palkintoihin sekä tallentuu Admin-sääntöjen kautta.
4. **1, 5 ja 12 pelaajan** testiraidit, **voitto + arkku + kulta** (`lootFlightStart`, `spiderGoldFlights`) ja **tappio** (`card_down`) toimivat virheettä.

### Koonnit ja selainverifiointi
Aja aina ennen toimitusta:

```powershell
npx tsc --noEmit
npm run build:worker
node --test server/*.test.mjs
$env:VITE_BASE = "/pirstale/"
npm run build
node scripts/prepare-pages.mjs
Remove-Item Env:VITE_BASE
```

Käynnistä paikallinen dev-palvelin (`npm run dev`, portti `5173`) ja tarkista selaimessa:
- **0 konsolivirhettä ja 0 epäonnistunutta verkkopyyntöä.**
- Pyöritä kameraa **180° bossin taakse** varmistaaksesi, ettei mallissa ole aukkoja selkäpuolella ja että hiirellä kääntö + rullazoom toimivat.
- Testaa **Intro**, **jokainen hyökkäys**, **sääilmiö** (rajautuu pelipöydän sisälle), **kuolema-cinematic + arkun saapuminen & avautuminen**, **12 pelaajan asettelu** sekä **Admin-sivun Sääilmiöt-paneeli**.
- Tarkista kuvakaappaus itse ennen linkin luovuttamista käyttäjälle!

### Virallistaminen hyväksynnän jälkeen
Kun käyttäjä hyväksyy esikatselun:
1. Lisää bossi `officialRaidBosses`-olioon tiedostossa [src/cards/raidBosses.mjs](../src/cards/raidBosses.mjs).
2. Aja testit + buildit uudelleen ja julkaise [Palvelimen julkaisuohjeen](pirstale-palvelin.md) mukaan.

---

## Kopioi tämä tehtävä toiselle agentille

> Lue ensin `docs/raidbossin-integrointi.md`, `docs/splat-kohtauksen-resepti.md` ja `AGENTS.md`. Rakenna uusi Pirstale-raidibossi ja sen 3D-areena suoraan esikatselupöytään (`/overlay/?preview=1&boss=<tunnus>`). Bossin nimi on **[täytä]**, teema/referenssi on **[liitä kuva tai kuvaus]**.
>
> Varmista ensimmäisellä yrittämällä:
> 1. **Varjolukki-muotoinen ovaali pelipöytä** (`seaRadii`), tasainen etuala 1–12 oikealle kortille ja 3D-sankarille, bossin HP-laatta keskellä bossin ja pelaajien välissä pinnan yläpuolella, sekä 100 % umpinainen 360° bossimalli (ei aukkoa takapuolella) varjoproksyineen.
> 2. **Valaistus & sivuvalot:** Pöydän sivuilla teemavalot, joiden valoisuutta voi säätää Dev-säädöistä (`cfg.streetLights`).
> 3. **Cinematicit:** Teemaan sopiva sisääntulo (`intro`), yksilöllinen kuolema-cinematic, sekä pelin virallinen `<IkiTreasureChest>`-palkintoarkku (putoaa taivaalta, lentää bossista tai nousee maan/veden alta teeman mukaan) synkronoituna `lootFlightStart`-aikaan.
> 4. **3–6 erilaista hyökkäystä** synkronoituna `resolveBattle`-aikajanaan, 3D-animaatioihin ja `StageCamera`-liikkeisiin.
> 5. **Areenakohtainen sääilmiö** (esim. sade, hiekkamyrsky, salamointi tai lumimyrsky) rajattuna tiukasti pelipöydän sisälle, elävästi animoituna ja erikseen säädettävissä Admin-sivun **Sääilmiöt**-osiossa (todennäköisyys + buffit/debuffit).
> 6. **Testipöytä + automatisoidut testit + selainverifiointi** (1, 5 ja 12 pelaajaa, voitto, tappio, arkku, 180° takapuolen tarkistus, 0 konsolivirhettä). Älä lisää bossia `officialRaidBosses`-kiertoon ennen hyväksyntääni, vaan palauta ensin esikatselulinkki.
