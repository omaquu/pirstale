# AGENTS.md — Pirstale Card Raid Project Guide

This document provides complete context, architecture, rules, and build/test commands for any AI agent or developer continuing work on **Pirstale Card Raid**.

---

## Start here

| Task | Instructions |
|---|---|
| Local setup, production publishing and OBS | [OHJE.md](OHJE.md) |
| HP705 deployment, SQLite, service credentials and Twitch/Kick login | [Server guide](docs/pirstale-palvelin.md) |
| Bring an existing boss into the game, connect its attacks and place player cards and characters | [Raid boss integration guide](docs/raidbossin-integrointi.md) |
| Boss model, attacks, hit timing, shadows and chest | [Boss and arena guide](docs/areenat-ja-bossit.md) |
| Raid arena, floor and props, 12 seat anchors, lights and camera | [Gaussian raid map guide](docs/gaussian-raidikartan-opas.md) |
| Gaussian modelling and scene review | [Scene recipe](docs/splat-kohtauksen-resepti.md) and [agent workflow](.agents/skills/pirstale-splat-scenes/SKILL.md) |
| Raid rules, cards and loot | [Game and design wiki](docs/game-wiki/README.md) |

Use [the seat formation](src/overlay/formation.ts) for gameplay positions. Use the [Iki-Turso sea arena](src/overlay/MyrskymeriArena.tsx) or [Varjolukki cavern](src/overlay/scenes/SpiderCavern.tsx) for implementation references. Review changes in the [test overlay](https://omaquu.github.io/pirstale/overlay/?preview=1) or its local equivalent.

## Feature ownership and verification

Before building or revising any Gaussian scene, arena or boss, read the [sharp Gaussian scene recipe](docs/splat-kohtauksen-resepti.md) and the [scene-building workflow](.agents/skills/pirstale-splat-scenes/SKILL.md). Establish the approved visual reference, floor footprint, camera scale and the expected surface coverage in the recipe before drawing. Add user-approved techniques and the preview used for approval to the recipe after the work.

Start with the [game and design wiki](docs/game-wiki/README.md). Check the relevant source and the actual scene before changing a shared file.

The live API and SQLite database run on the HP705 in the `pirstale` container. GitHub Pages builds the public frontend and reads the API URL from `PIRSTALE_HOSTED_API_BASE` in `omaquu/pirstale`. Publish API and database changes through the HP705 service documented in the server guide. Cloudflare Worker and D1 are legacy deployment paths. The server guide records the HTTPS ingress separately.

The in-game **Peliwiki** is written for players. Derive pack contents, odds and card sources from the same released catalog used by the game. Keep developer notes in the repository. When changing a pack, verify that a player can search for one of its cards, find the pack and follow the link back to its contents.

- **New arena or boss.** Use the approved scene or generated multi-view reference to build Gaussian geometry in world space. Keep the 12 seat anchors, card rendering, shadows and OBS framing. Put unapproved bosses in a separate preview. Read the released list from `src/cards/raidBosses.mjs` in the server and selectors.
- **Gaussian shape.** Assign the material-aware round or angular footprint while generating each surface, preserve its tag through decimation and sorting, and check Auto, Round and Square on a real raid camera. See [the arena guide](docs/areenat-ja-bossit.md).
- **Movement and weapons.** Tie contact, projectiles, water deformation and damage to the same event time. Validate front and side poses, clipped hands, weapon grip and double hits. Check every weapon category on the actual Gaussian player.
- **Faces and equipment.** Fit to the selected base in its local rest coordinates. Check forehead hair and skin separately. Rotate the model while attacking in both the workshop and the raid.
- **Raid rules.** Resolve randomness and rewards on the server. Persist weather, queue order and outcomes. Exercise reconnection, old saves, simultaneous joins and retries with the same profile.
- **Cards and results.** Use the existing inventory card renderer and the settled combat report. Check zero damage, ties, fewer than three participants and a full 12-player table.
- **Duels.** Snapshot the server-owned legal lineup and persist the resolved timeline once. Test a retry, an absent challenger, rank ties and both viewers using the same immutable match. Document schema migrations and test them on a copy of the hosted SQLite database.
- **Performance and release.** Lazy-load test arenas. Measure frame times and keep the OBS board visible. Ask a second reviewer to test the integrated path. Build for Pages, type-check the shared API, run the engine tests and confirm the deployment result. Deploy frontend changes through Pages and live API changes through the HP705 service.
- **Design changes.** Mark proposals clearly in the wiki. Store balance choices alongside their formula and acceptance test. Ask the owner to approve new visual effects after showing the preview.

## 1. Project Overview
- **Repo:** `https://github.com/omaquu/pirstale.git` (branch `main`)
- **Live GitHub Pages:** `https://omaquu.github.io/pirstale/`
  - `/play/` — **Player hub** (raid, inventory, shop, trading and casino). `/play/#wiki` opens the player-facing Peliwiki.
  - `/korttipaja/` or `/viewer/` — **Korttipaja** (card workshop, pack opener and 3D hero preview)
  - `/overlay/` — **3D OBS Raid Overlay** (use `?obs=1` in OBS and `?preview=1` for the test controls and Dev panel)
  - `/admin/` — **Broadcaster Admin Panel** (boss rotation, raid controls and Dev graphics settings)
  - `/privacy.html` — **Privacy Policy** (for Twitch Extension Console)
- **Language:** UI copy & user-facing strings are in **Finnish**. Keep code comments/identifiers clean English.
- **Tech Stack:** React 19 + TypeScript + Vite 7 + Three.js / `@react-three/fiber` + `@react-three/drei` + `@react-three/postprocessing` + custom GLSL splat/card/table shaders + hosted Node 24 API and SQLite (`server/hosted-api.mjs`) + Node local dev server (`server/workshop.mjs`).

---

## 2. Directory Map

| Path | Purpose |
|---|---|
| `src/main.tsx` | App routing (`play`, `korttipaja`, `viewer`, `overlay`, `admin`), battle timeline playback, Dev trial panel, local preview state |
| `src/cards/heroes.mjs` | Hero roster (`Nyx`, `Lilith`, `Kira`, `Lyra`, `Vesper`, `Selene`, `Iris`, `Astra`, `Mira`), rarity tiers (`0..5`), traits, lore, hero Ultimates |
| `src/cards/equipment.mjs` | Weapons & equipment definitions, `readDraft`, `enforceDraftLimits`, `cardStats` (including `dodge`, `doubleAttack`, `lootLuck`, `rarityFind`), `maxGearSlotsForTier`, `maxUsesForTier`, `hasUltimateForTier` |
| `src/cards/card.ts` | `assembleCard()`, `Card`, `RaidRound`, `BattleEvent`, `ChestDrop`, `CombatReportEntry` types |
| `src/cards/face.ts` | 512×720 Canvas 2D card renderer (6 top-right slot squares, stats, Epic+ Ultimate text, durability, lore) |
| `src/cards/wear.ts` | `cardWearLevels(condition)`, ragged edge clip polygon, micro-scratch/smudge/edge-wear canvas painter (excludes portrait region) |
| `src/cards/skillEffects.ts` | Maps weapons/elements/ultimates/shield-bash to 3D `SplatFx` specs and Finnish skill callouts |
| `src/overlay/RaidScene.tsx` | R3F `<Canvas shadows="soft">`, reactive `StageCamera`, boss floor gauge, tabletop cards, popups, loot packs, postprocessing bloom |
| `src/overlay/InkActors.tsx` | Offscreen FBO pixel-art splat renderer (`raid.splatbin`), articulated 3D heroes (arms with hands & 4 fingers, attack/block/dodge/dance animations), 5 bosses, Treasure Chest, `PracticeDummyActor`, `LootLightShow`, `CastShadowBlob` |
| `src/overlay/HologramCard.tsx` | 3D tabletop card mesh with vertex corner curl (`wearFrontVertex`), opaque portrait backing, foil shimmer, grayscale broken state, flush tabletop debuff/HP/buff HUD |
| `src/overlay/formation.ts` | Shared positions for the 12 raid seats and related actor and effect anchors |
| `src/overlay/RitualTable.tsx` | Round ritual tabletop with matte woven billiard baize cloth shader, pixelation/dither shader, 12 curved card slots, 2 flanking dynamic lamps |
| `src/overlay/SplatFx.tsx` | 3D volumetric Gaussian/pixel splat combat FX (`projectile`, `beam`, `slash`, `ring`, `pillar`, `rain`, `shield`, `burst`, `arrow`, `punch` black ink lines) |
| `src/overlay/DevRenderPanel.tsx` & `devRenderSettings.ts` | Persisted graphics, camera, tabletop pixel/dither, popup size/fade sliders & live preview widget |
| `src/viewer/Workshop.tsx` | Korttipaja UI: big active HeroCard, send-to-round + auto-send checkbox, 3D Hero + Harjoitusvartija preview, paginated `<`/`>` carousels for heroes/weapons/equipment, pack opener, sacrifice repair |
| `src/viewer/HeroCard.tsx` & `CurledCardCanvas.tsx` | Interactive card stage, 1:1 full-size back-stack cards, 6 top-right individual hover tooltips, exact ortho 3D corner-curl renderer when `uses <= 4` |
| `src/viewer/HeroPreview3D.tsx` | Horizontal-only 360° hero turntable + live attacking demo against miniature 3D Harjoitusvartija |
| `server/workshop-core.mjs` | Runtime-agnostic game engine: `resolveBattle`, released boss roster from `src/cards/raidBosses.mjs`, chest loot drops, combat report, profile & round state machine |
| `server/hosted-api.mjs` and `server/sqlite-d1.mjs` | Live HTTP API, raid scheduling and transactional SQLite storage on the HP705 |
| `worker/workshop-api.ts` and `worker/player-auth.ts` | Shared API, player OAuth, session signing and Twitch Extension JWT verification |
| `worker/index.ts` | Legacy Cloudflare adapter kept in source. The live HP705 entry point is `server/hosted-api.mjs`. |
| `scripts/bake-actors.cjs` | Procedural SDF baker producing `public/cards/actors/raid.splatbin`, `parts.json`, and `poses.json` |
| `scripts/build-twitch.mjs` | Builds CSP-clean Twitch Extension bundle into `dist-twitch/` (`panel.html`, `mobile.html`, `config.html`, `video_overlay.html`) |
| `scripts/prepare-pages.mjs` | Copies SPA route stubs for GitHub Pages (`404.html`, `play/`, `korttipaja/`, `viewer/`, `overlay/`, `admin/`, `.nojekyll`) |
| `public/privacy.html` | Public Privacy Policy page served at `/privacy.html` |

---

## 3. Core Game Rules (Do Not Break!)
1. **Fixed equipment slots by hero rarity**:
   - **Weapon and outfit** unlock at Common, **glasses** at Uncommon, **ears** at Rare, **tail** at Epic, and **wings** at Legendary.
   - Follow that order on card faces and validate against the saved hero on the server.
2. **Rarity Durability Caps (`maxUsesForTier`)**:
   - Common: `5`, Uncommon: `8`, Rare: `12`, Epic: `16`, Legendary: `22`, Unique: `Infinity` (never breaks; auto-send caps at `30` rounds).
3. **Card Wear Thresholds (`cardWearLevels`)**:
   - `uses > 8`: pristine (`0` scratches, `0` curl).
   - `uses <= 8`: micro-scratches & edge wear appear (strictly outside character portrait box!).
   - `uses <= 4`: 3D corner curling begins; flipping card over bends back corners in the opposite Z direction.
   - Broken/fallen card (`hp === 0` or `uses === 0`): crisp **center tear in Korttipaja**. The tabletops retain their combat-specific fallen-card treatment.
4. **Ultimates (`hasUltimateForTier`)**:
   - Only **Epic, Legendary, and Unique (`tier >= 3`)** heroes charge & cast Ultimates.
   - Card face shows the Ultimate line ONLY when `card.hasUltimate` is true (never print "Ei Ultimatea" on the card).
5. **Weapons & Combat Mechanics**:
   - **Unarmed (`weapon === null`)**: `Perustaistelija`, basic melee punch (`👊 PERUSLYÖNTI`) with black ink impact lines (not magic/lightning).
   - **Tankki (`shield` / Riimukilpi)**: holds knight sword in main hand + Riimukilpi in off-hand. Uses **🛡 KILPI-ISKU** (1-turn Aggro/Taunt + golden shield shockwave, **2-turn cooldown**) and **⚔ MIEKKA-ISKU** on cooldown turns.
   - **Healer (`relic` / Aamunkajo)**: casts **✨ VALONSÄDE** as a golden-white light beam (`beam: true`), never a fireball.
   - **Archer (`bow`)**: shoots 3D energy arrows (`mode 8`).
   - **Dodge / Evade**: `cardStats.dodge` % chance to avoid boss damage & debuffs completely (`💨 VÄISTI!` + sidestep animation).
   - **Released bosses**: Use `officialRaidBosses` for the Admin roster. Keep new bosses in preview until the owner approves them. Season rotations are opt-in for newly released bosses. Onnenpotti can also appear between rotation encounters.
   - **Initiative**: One d6 roll starts each battle. Rolls 1–3 favor the boss, 4–6 favor the party. Player turns follow the tabletop from left to right.
   - **Tabletop Nameplates**: Always display player's Twitch/Kick username (`card.player || 'Katsoja'`).

---

## 4. Essential Commands (Windows PowerShell)
Run from the Pirstale repository root.

```powershell
# Local dev (Vite + Node workshop server)
npm ci
npm run dev

# Typecheck + production build
npm run build

# Shared TypeScript API check (no deployment)
npm run build:worker

# GitHub Pages SPA build
$env:VITE_BASE = "/pirstale/"
npm run build:pages
Remove-Item Env:VITE_BASE

# Twitch Extension CSP-clean bundle (outputs dist-twitch/)
$env:VITE_API_BASE = "https://pirstale-api.omaquu.com"
npm run build:twitch

# Rebuild 3D splat actors after editing scripts/bake-actors.cjs
node scripts/bake-actors.cjs

# Server tests
node --test server/*.test.mjs
```

---

### Standalone player login and shared rooms

The live Pages deployment uses `PIRSTALE_HOSTED_API_BASE` for the HP705 API and its shared SQLite database. Without a configured backend, Pages can use a separate game in each browser.

The Twitch and Kick OAuth callbacks use `https://omaquu.github.io/pirstale/play/`. Follow the [player login setup](docs/pirstale-palvelin.md#twitch--ja-kick-kirjautuminen) to register the applications and set the service's environment file.

## 5. Technical Pitfalls & Conventions
- **WebGL ShadowMap + Offscreen FBO**: Keep `<Canvas shadows="soft">` (NEVER `"percentage"` / VSMShadowMap) and always disable/restore `gl.shadowMap.enabled` around `InkActors` offscreen FBO renders, or bosses disappear!
- **RitualTable Felt Z-Height**: The billiard felt circle (`feltMat`) MUST remain above `TableBand` cylinder top (`TableBand` at `y = -0.056`, felt at `y = 0.008`), otherwise the cylinder hides the cloth texture and pixelation shader.
- **Service credentials**: Keep production credentials and private database copies on the server. Use the root-owned `/etc/pirstale/hosted-api.env` for the HP705 API.
- **Scope Discipline**: Do not refactor, reformat, or modify unrelated code outside the user's explicit request.
