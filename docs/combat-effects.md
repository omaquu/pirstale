# Taisteluefektit

Pirstale käyttää paikallisesti [Patchin `patch/pixel-effects` (pixelfx) -kirjastoa](https://patch.gg/patch/pixel-effects) (julkaisu `v1.0.4`, MIT-lisenssi). Kaikki **232 koodipohjaista pikseliefektiä** ja **27 väripalettia (`PAL`)** ovat mukana kansiossa `vendor/pixelfx/fx/` ja dokumentoitu täydellisesti tiedostossa [docs/pixel-effects-catalog.md](pixel-effects-catalog.md).

## Ajonaikainen renderöinti (`PatchPixelFx`)

3D-areena piirtää efektit reaaliajassa `<PatchPixelFx>`-komponentilla (`src/overlay/PatchPixelFx.tsx`), joka lataa tarvittavan efektin laiskasti (`import.meta.glob`) ja tukee kaikkia `patch/pixel-effects`-lohkon kontrolleja (`effect`, `palette`, `speed`, `size`, `mirror`, `character`, `seed`, `again`/replay).

| Tilanne | Live Patch Pixel Effect | Väripaletti (`PAL`) |
|---|---|---|
| Kuunsirppi (`blade`) | `melee/scythe-reap` | kortin elementti (`fire` / `blood` / `own`) |
| Ketunjousi (`bow`) | `projectiles/arrow` + `lightning/zap-hit` | `electric` / `volt` |
| Varjosauva (`wand`) | `arcane/arcane-orb` tai `fire/fireball` | `arcane` / `fire` / `shadow` |
| Aamunkajo (`relic`) | `holy/smite` + parannus `holy/heal` | `holy` / `heal` |
| Kriittinen osuma | `impacts/crit-hit` + `ui/crit-number` | `own` / `gold` |
| Tavallinen osuma / vastaisku | `impacts/hit-spark` + `ui/damage-number` | `own` |
| Ultimate (elementeittäin) | `fire/meteor`, `ice/frost-nova`, `lightning/lightning-strike`, `holy/holy-pillar`, `arcane/star-fall` | kortin elementti / harvinaisuus |
| Luuvartijan vastaisku | `melee/claw-swipe` | `ice` / `bone` |
| Varjolukin vastaisku | `nature/poison-cloud` | `poison` |
| Bossin kukistuminen | `explosions/plasma-explosion` | `arcane` / `ice` |
| Kortin tuhoutuminen | `spawn/dissolve-burn` | `fire` |
| Kortin palavat reunat | `fire/card-flames` (Pirstalen oma mukautus) | tuli / harvinaisuusväri |

Testipöydän **Efektiselain** antaa esikatsella kaikkia 232 efektiä, 28 palettia, kokoja ja nopeuksia suoraan 3D-areenalla.

MIT-lisenssi ja tekijätiedot ovat kansioissa `vendor/pixelfx/LICENSE` ja `vendor/pixelfx/NOTICE.md`.
