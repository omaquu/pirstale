# Pirstale – Patch Pixel Effects -luettelo (232 efektiä)

Lähde: **`patch/pixel-effects`** ([patch.gg/patch/pixel-effects](https://patch.gg/patch/pixel-effects)), julkaisu `v1.0.4` (MIT-lisenssi).
Kaikki 232 koodipohjaista pikseliefektiä sekä 27 väripalettia (`PAL`) ovat paikallisesti projektin kansiossa `vendor/pixelfx/fx/` ja ladattavissa ajonaikaisesti laiskasti `<PatchPixelFx>`-komponentilla (`src/overlay/PatchPixelFx.tsx`) ilman raskasta alkupakettia.

## Käyttö koodissa (Pirstale)

```tsx
<PatchPixelFx
  effect="fire/meteor"      // Mikä tahansa alla olevista 232 ID:stä
  palette="arcane"          // "own" tai mikä tahansa 27 PAL-paletista
  speed={1.2}               // 0.1 .. 3.0
  size="large"              // "small" | "medium" | "large"
  mirror={false}            // Peilaa vaakasuunnassa
  character={false}         // Näytä/piilota stand-in hahmo
  seed={1}                  // 1 .. 9999
  position={[0, 1.4, -2.1]}
  playKey={eventId}         // Vaihtuminen laukaisee Replay ("again") -toiston
/>
```

## Lohkon kontrollit ja triggerit (`latest_release.block`)

| Control ID | Tyyppi | Arvoalue / Vaihtoehdot | Oletus | Kuvaus |
|---|---|---|---|---|
| `effect` | choice | 232 efektiä (20 kategoriaa) | `fire/campfire` | Which of the 232 effects plays, by kind. |
| `palette` | choice | 28 vaihtoehtoa (`own` + 27 PAL-palettia) | `own` | Recolours the effect with one of the colour ramps, or keeps its own colours. |
| `speed` | number | 0.1 – 3 (askel 0.05 Ã) | `1` | How fast it plays: 1 is as made. |
| `backdrop` | choice | `auto`, `dark`, `ground`, `sky`, `light`, `black` | `auto` | What it plays over: the one it was made for, or another. |
| `size` | choice | `small`, `medium`, `large` | `medium` | How big the effect shows in the frame. |
| `mirror` | toggle | boolean (`true` / `false`) | `false` | Plays it facing the other way. |
| `character` | toggle | boolean (`true` / `false`) | `true` | Shows the stand-in character for effects that act on one (slashes, buffs, status). |
| `seed` | number | 1 – 9999 (askel 1) | `1` | The same effect and seed always play the same way: a new seed plays it a little differently. |

**Triggerit:**
- `again` (**Replay**): Plays it again from the start.

## Väripaletit (`palette` / `PAL` — 27 kpl + `own`)

`own` (Its own) · `fire` (Fire) · `ember` (Ember) · `lava` (Lava) · `smoke` (Smoke) · `dust` (Dust) · `ice` (Ice) · `water` (Water) · `electric` (Electric) · `volt` (Volt) · `poison` (Poison) · `holy` (Holy) · `heal` (Heal) · `arcane` (Arcane) · `shadow` (Shadow) · `blood` (Blood) · `earth` (Earth) · `stone` (Stone) · `gold` (Gold) · `leaf` (Leaf) · `wood` (Wood) · `metal` (Metal) · `bone` (Bone) · `neon` (Neon) · `cyber` (Cyber) · `matrix` (Matrix) · `candy` (Candy) · `night` (Night)

## Kaikki 232 efektiä kategorioittain

### Fire (12)

| Effect ID | Nimi | Koko (px) | Kesto | Loop | Kuvaus |
|---|---|---:|---:|:---:|---|
| `fire/brazier` | Brazier | 112×148 | 3s | ✓ | An iron bowl on a tripod heaped with glowing coals and a big roaring fire, sparks and embers streaming up off it, light on the iron and the floor. |
| `fire/campfire` | Campfire | 128×128 | 3s | ✓ | Crossed logs on a bed of coals and a lively fire: tongues that lick and leap, popping sparks, embers drifting up, smoke curling off, a warm pool of light. |
| `fire/candle` | Candle | 56×76 | 4s | ✓ | A wax candle in a brass dish: a calm flame with a blue root that sways and stretches, a halo of light, motes drifting in it, a bead of wax running down a drip. |
| `fire/fire-breath` | Fire breath | 160×116 | 1.5s | ✓ | A roaring cone of fire streaming right from the mouth: white-hot at the lips, billowing out and cooling to red and smoke at its edges, sparks thrown out ahead. |
| `fire/fire-ring` | Fire ring | 224×128 | 3.9s | — | A white flash at the feet, then flames race outward along the floor in a ring, flaring as the front passes and burning down behind it over a smouldering scorch. |
| `fire/fire-tornado` | Fire tornado | 120×152 | 2s | ✓ | A spinning funnel of fire: spiral bands turning round it, licks flung off its sides, a ring of flame whirling at its foot, embers orbiting it in and out of view. |
| `fire/fireball` | Fireball | 136×56 | 1.2s | ✓ | A fireball flying right: a churning white-hot head with a corona of flame, a long torn tail of flame puffs cooling into smoke, embers shed behind. |
| `fire/flame-pillar` | Flame pillar | 184×256 | 5s | — | The floor cracks and glows, a column of fire erupts white-hot and roars, spewing embers and shedding flame, then collapses into rolling smoke. |
| `fire/flamethrower` | Flamethrower | 184×104 | 1.6s | ✓ | A pressurised jet shooting right: a blue pilot at the nozzle, a tight stream with surges racing down it, a sputter, burning drops falling off, a tip that curls up into smoke. |
| `fire/meteor` | Meteor | 272×232 | 5s | — | A burning rock streaks in from the upper left in a comet of fire and smashes into the floor: a white flash, a fireball, rocks and brands thrown, a glowing crater that cools. |
| `fire/spirit-flame` | Spirit flame | 80×124 | 3s | ✓ | A cold blue-teal ghost fire floating in the air: a bright rim round a hollow dark heart, a wave climbing its wispy tail, curls breaking off, cold sparks rising. |
| `fire/torch` | Torch | 72×120 | 2s | ✓ | A wall torch on an iron bracket: a licking flame leaping off a pitch-soaked wrap, licks and puffs torn off its tips, smoke, embers, a flickering light on the wall. |

### Explosions (12)

| Effect ID | Nimi | Koko (px) | Kesto | Loop | Kuvaus |
|---|---|---:|---:|:---:|---|
| `explosions/barrel-explosion` | Barrel explosion | 300×240 | 5.2s | — | An explosive barrel shudders, its lid bulging and spitting flame, then blows: a fireball column, staves and the lid flying, burning fuel splashed over the floor. |
| `explosions/big-explosion` | Big explosion | 360×300 | 7.2s | — | A huge ground blast in three beats: a white dome, a rolling fireball that climbs into a mushrooming smoke column, heavy rocks, and fires left burning. |
| `explosions/cartoon-pow` | Cartoon POW | 184×144 | 1.05s | — | A comic-book hit: a jagged two-tone burst star slams in with a shake and boiling edges, POW! drops in letter by letter, action lines fly, then it all snaps away. |
| `explosions/dirt-explosion` | Dirt explosion | 260×240 | 3.6s | — | A buried charge goes off: a flash under the floor, a V of dirt clods and grit thrown high, a brown dust plume that billows and settles, and a crater left behind. |
| `explosions/firework-burst` | Firework burst | 240×248 | 3.6s | — | A shell climbs, slows and bursts into a sphere of coloured trailing stars round a gold core; they droop, crackle into white pops and fade, leaving glitter. |
| `explosions/firework-rocket` | Firework rocket | 300×300 | 3.8s | — | A rocket fizzes off the ground on a sparkling gold trail, coasts, and bursts into a palm: heavy gold fronds arc out, droop on glittering trails and crackle at the tips. |
| `explosions/grenade` | Grenade | 300×200 | 4.2s | — | A grenade is lobbed in, bounces, rolls to a stop with its fuse fizzing, shudders, then blows: a white flash, shrapnel streaks, sparks, a small fireball and a scorch. |
| `explosions/implosion` | Implosion | 208×184 | 1.65s | — | Everything is sucked in: streaks and grit rush inward, rings contract and a dark sphere collapses onto a crushed white point; a beat of stillness, then a sharp pop. |
| `explosions/nuke` | Nuke | 400×320 | 9s | — | A blinding white frame, then a fireball lifts on a thin stem into a wide rolling cap that glows from inside; a white skirt flashes and a dust surge sweeps the floor. |
| `explosions/plasma-explosion` | Plasma explosion | 224×200 | 1.7s | — | A blue-violet energy blast with no smoke: a white flash, a ball of plasma swelling into a thinning shell, shock rings in and out of depth, lightning arcs crackling off it. |
| `explosions/small-explosion` | Explosion | 300×240 | 5.4s | — | A ground blast: a white flash and shock rings, fire that cools into a rolling smoke column, sparks, burning brands that land and keep burning, tumbling rocks and a glowing scorch. |
| `explosions/smoke-bomb` | Smoke bomb | 260×176 | 5s | — | A round canister clinks down, fuse sparking, and pops: thick grey-violet smoke gushes out, rolls along the floor, billows into a cloud that hides all, then thins to wisps. |

### Water (12)

| Effect ID | Nimi | Koko (px) | Kesto | Loop | Kuvaus |
|---|---|---:|---:|:---:|---|
| `water/bubbles` | Bubbles | 104×112 | 4s | ✓ | Bubbles stream up from a vent of pebbles, wobbling and swelling as they rise, flare as they cross shafts of light from the surface, then dome up and pop there. |
| `water/drip` | Drip | 72×88 | 1.6s | ✓ | A bead swells under a wet stone tip and catches the light, pinches off, falls stretched by its speed and plinks into a puddle with a crown, a ring and a tiny rebound. |
| `water/fountain` | Fountain | 120×104 | 2s | ✓ | A stone basin; a jet rises from its spout and blooms into glassy arcs that break into beads, fall back and plink into the water with rings. |
| `water/geyser` | Geyser | 184×168 | 5s | — | A pool heaves and burbles faster and faster, then blasts a white column of water skyward with a churning foam head; it rains back down in drops and steam, slumps and sputters out. |
| `water/rain-splash` | Rain splash | 176×80 | 2.4s | ✓ | A low close-up on one puddle in the rain: big drops land in crowns that throw beads and a rebound jet, rings spread and interfere, a lamp's reflection wobbles on the water. |
| `water/ripples` | Ripples | 136×52 | 2s | ✓ | A drop plinks on still dark water and rings spread out across it at a low angle: the swell of each ring catches the light, crests glint, and they fade into the calm. |
| `water/splash` | Splash | 176×100 | 2.5s | — | A stone drops into still water: a white hit, a crown that tears into droplets arcing out to plink down with rings, a jet that bounces back, foam and drifting mist. |
| `water/water-jet` | Water jet | 188×80 | 1s | ✓ | A pressurised stream blasts right: a tight glassy rod with surges running down it that swells, roughens, bends under its weight and breaks into chunks, spray and mist. |
| `water/water-orb` | Water orb | 100×108 | 3s | ✓ | A sphere of water floats and wobbles: a current circles inside it, the floor shows upside down through it, it shines, light gathers on the floor under it, and drips fall and plink. |
| `water/waterfall` | Waterfall | 144×136 | 2s | ✓ | A river pours from a notch in a rock outcrop: a white curl, a deep sheet that splits into strands, churning foam, spray, drifting mist and rings on a dark pool. |
| `water/wave-crash` | Wave crash | 224×104 | 3.2s | — | A swell rolls in and steepens, its lip throws forward and curls over a dark barrel, then crashes into a burst of white foam and spray that surges on and fades to lace. |
| `water/whirlpool` | Whirlpool | 128×84 | 3s | ✓ | Seen from above, dark water winds into a vortex: foam arms spiral in, darkening as they're drawn down into a deep eye with a lit far rim, flecks of foam circling in after them. |

### Ice (10)

| Effect ID | Nimi | Koko (px) | Kesto | Loop | Kuvaus |
|---|---|---:|---:|:---:|---|
| `ice/blizzard-vortex` | Blizzard vortex | 128×116 | 2s | ✓ | A swirling snow tornado: wind bands spin up a leaning funnel, flakes and ice crystals orbit in front and behind, snow boils at its foot and cold light fills its throat. |
| `ice/freeze` | Freeze | 176×128 | 4s | — | Frost races in and climbs the character, turning it to ice; a faceted block crystallizes round it pane by pane, glints, cracks and bursts, and the character thaws free. |
| `ice/frost-breath` | Frost breath | 184×104 | 1.2s | ✓ | A cone of icy wind blowing right: frost puffs billow out, swell and sink, wind streaks race through, ice crystals tumble and glint off a white-hot mouth. |
| `ice/frost-nova` | Frost nova | 288×192 | 3.4s | — | Frost spirals into a spinning snowflake, then a wave blooms three rings of ice crystals round the caster; snow drifts, frost creeps, and the ice melts back into the floor. |
| `ice/ice-crystal` | Ice crystal | 96×100 | 3s | ✓ | A floating ice crystal turning slowly in its own cold light: its facets brighten and darken as they turn, glints flash on them, frost motes circle it. |
| `ice/ice-lance` | Ice lance | 176×64 | 0.8s | ✓ | A faceted ice spear flying right: a light pulse runs through its core, rings of cold air shear off the tip, frost peels off into a wake and crystals shed behind it. |
| `ice/ice-shatter` | Ice shatter | 224×112 | 2.8s | — | A block of ice takes a hit from the left: it jolts, cracks race over its faces, it flashes white and bursts into chunks that tumble, bounce and skid off in a roll of ice dust. |
| `ice/ice-spikes` | Ice spikes | 264×112 | 3s | — | A frost line races along the floor and clusters of jagged ice blades burst up behind it in a rising wave, glint, flash white together and shatter into toppling shards. |
| `ice/icicle-fall` | Icicle fall | 152×120 | 2.6s | — | An icicle drips and trembles, snaps off its frosted root, drops, stabs the floor and bursts into skidding shards, splinters and rolling frost. |
| `ice/snowflake-burst` | Snowflake burst | 140×120 | 3.2s | — | A cold pop: frost gathers and flashes white in a ring, then crisp six-armed snowflakes spin out, slow, twinkle and drift down to settle and melt. |

### Lightning (11)

| Effect ID | Nimi | Koko (px) | Kesto | Loop | Kuvaus |
|---|---|---:|---:|:---:|---|
| `lightning/ball-lightning` | Ball lightning | 136×104 | 4s | ✓ | A crackling ball of plasma drifts on a wandering loop, spitting arcs off its skin and leaving a wake of fading motes, and zaps the floor when it dips low. |
| `lightning/chain-lightning` | Chain lightning | 248×104 | 1.8s | — | A bolt leaps from the caster's hand through three targets in turn; each flashes, sparks and grounds itself to the floor while the arcs between them flicker, then the chain snaps. |
| `lightning/charge-up` | Charge up | 272×184 | 2.7s | — | Sparks streak and arcs whip in to a crackling core at the caster's hand that swells and pulses faster, then it flashes and bursts: bolts every way, a ring, a spray of sparks. |
| `lightning/electrified` | Electrified | 108×92 | 2s | ✓ | Current runs through a character: arcs crawl over and leap across the body, sparks spit off, the body flares to an electric silhouette on each jolt, and the feet ground out. |
| `lightning/lightning-strike` | Lightning strike | 240×264 | 3s | — | A targeted strike: a sigil charges on the floor, the scene darkens, a thick bolt slams into it, arcs race out along the cracks it splits, the channel crumbles to a scorch. |
| `lightning/plasma-ball` | Plasma ball | 112×104 | 3s | ✓ | A glass globe on a dark pedestal: wandering plasma tendrils reach from the core to the glass and fan out in bright feet where they touch it, lighting the stand and floor. |
| `lightning/spark-arc` | Spark arc | 124×120 | 2s | ✓ | A climbing arc between two rods: it strikes white at their narrow foot, climbs on rising heat as it stretches and bows, sputters and snaps at the top, then strikes again. |
| `lightning/storm-cloud` | Storm cloud | 168×176 | 3s | ✓ | A storm cloud boils overhead, billows lit from inside by flickering discharges, ragged scud under its flat dark base; rain slants down and once a loop a bolt cracks to the floor. |
| `lightning/tesla-coil` | Tesla coil | 224×136 | 2.4s | ✓ | A copper coil under a steel torus throws branching arcs that lash out in volleys and now and then strike the floor in a spray of sparks, lighting the metal and the ground. |
| `lightning/thunderclap` | Thunderclap | 288×156 | 1.9s | — | A thunderclap round the caster: a white flash, forked bolts burst out and stab the floor, a heavy shock ring tears across the ground raising dust and grit, sparks streak away. |
| `lightning/zap-hit` | Zap hit | 144×112 | 0.9s | — | A contact zap: an arc snaps in from the left, the hit point overloads into a knot of tiny crackling zigzags, a fern of burn marks glows outward, sparks jink away, ozone puffs. |

### Sci-fi (12)

| Effect ID | Nimi | Koko (px) | Kesto | Loop | Kuvaus |
|---|---|---:|---:|:---:|---|
| `scifi/emp-blast` | EMP blast | 152×116 | 3.2s | — | A disc charge ticks, pops white, and a bubble of rolling scanlines swells out with arcs crawling its skin; it strobes, tears and shorts out into falling dead pixels. |
| `scifi/energy-core` | Energy core | 112×100 | 2.4s | ✓ | A plasma core beating in a steel cage: it swells and throws a shock ring on each beat, two tilted rings orbit it, and arcs jump to the bars and spark. |
| `scifi/force-field` | Force field | 184×104 | 2.4s | ✓ | A glassy dome of hex plates over the hero: plates glint, tracers from the right slam into it, a ripple and cracks of light race across, sparks glance off. |
| `scifi/glitch` | Glitch | 88×64 | 2.4s | ✓ | The hero's signal breaks up in bursts: an RGB split, slices torn sideways, rows smeared out, junk blocks and dead pixels, then snaps back clean. |
| `scifi/hologram` | Hologram | 112×104 | 4s | ✓ | A floor projector throws a cone of light holding a turning wireframe model: scanlines roll through it, a data ring circles it, and it flickers, tears and jitters. |
| `scifi/jetpack` | Jetpack | 96×116 | 2s | ✓ | Twin thrusters fire straight down: white-hot cores with shock diamonds inside ragged flames, puffs that cool into smoke billowing below, lit by the fire. |
| `scifi/laser-grid` | Laser grid | 128×84 | 3s | ✓ | Security lasers between two steel posts: red beams slide and scissor across, dust and haze light up only where they cut through, and the floor sweepers scorch and spark. |
| `scifi/scanner` | Scanner | 112×78 | 3.2s | ✓ | Brackets snap onto the hero, a scan line sweeps head to toe leaving a cooling outline, and a readout counts up to OK before it all lets go. |
| `scifi/teleporter-pad` | Teleporter pad | 96×104 | 2.4s | ✓ | A steel pad glows on the floor, its rings rippling outward; a soft column of light rises off it and rings of light lift away, sparkles drifting up through them. |
| `scifi/tractor-beam` | Tractor beam | 120×132 | 3s | ✓ | A hovering pod projects a cone of light to the floor; rocks tear loose in puffs of dust and spiral up spinning into the lens while rings of light climb the beam. |
| `scifi/warp-in` | Warp in | 192×168 | 3s | — | A beam slams down, rings run down it and a scanline paints the hero in from head to toe, white-hot pixels cooling to their own colors; the beam pinches shut in sparks. |
| `scifi/warp-out` | Warp out | 128×168 | 2.6s | — | The hero's outline flickers on, they flash white and break into light from the head down, streaming up a beam that lifts off the floor and pinches shut. |

### Melee (12)

| Effect ID | Nimi | Koko (px) | Kesto | Loop | Kuvaus |
|---|---|---:|---:|:---:|---|
| `melee/claw-swipe` | Claw swipe | 128×96 | 0.9s | — | Three claw marks rake down one after another, white-hot, cooling through orange to red, then close up from both ends and leave a dotted scar, with hot flecks and drips. |
| `melee/dagger-flurry` | Dagger flurry | 148×104 | 0.95s | — | A flurry of small quick crescents at every angle in front of the fighter, each with a flick of sparks, finished by one big cut that glints and bursts. |
| `melee/double-slash` | Double slash | 164×108 | 0.8s | — | A down cut, then an up cut that crosses it: the moment the X closes both strokes flash white, the crossing bursts with light and sparks, and a dotted X lingers. |
| `melee/hammer-smash` | Hammer smash | 208×112 | 2s | — | A hammer drops in front in a wedge of motion: a white slam with rays, a dome of force, a dent with cracks, rocks thrown up that bounce and settle, and dust. |
| `melee/heavy-cleave` | Heavy cleave | 208×116 | 1.9s | — | A glint over the head, then a thick ember arc accelerates over the top into the floor: a white slam, glowing cracks, dust rolling both ways, grit and rising embers. |
| `melee/scythe-reap` | Scythe reap | 184×116 | 2.1s | — | A slow, huge dark crescent reaps round the front with a pale ghostly edge; it hangs, then tears away from the tail into curling wisps and cold vapour. |
| `melee/spear-sweep` | Spear sweep | 216×84 | 1.5s | — | A wide low sweep at shin height: a long flat crescent swings from behind the legs round the front, and the wind of it kicks a wake of dust and grit along the floor. |
| `melee/spin-slash` | Spin slash | 208×104 | 0.8s | — | The blade whirls once round the waist on a tilted plane, behind the body and back in front; the closed ring flares white, dissolves into a dotted trace and throws sparks. |
| `melee/sword-slash` | Sword slash | 136×104 | 0.75s | — | A tilted crescent whips round in two frames, cools from white to deep blue as it trails off, glints at the tip and throws sparks. |
| `melee/thrust` | Thrust | 196×76 | 0.75s | — | A piercing stab: a bundle of streaks shoots out from the hand to a point, a long four-point star flares at the tip with a pierce ring, sparks and speed lines. |
| `melee/uppercut` | Uppercut | 132×128 | 0.85s | — | A crescent rises from the floor past the face, and at the top a comic impact star bursts: bold outline, hot core, burst lines, twinkles and sparks. |
| `melee/whip-crack` | Whip crack | 192×80 | 0.85s | — | A whip rolls out to the right as a loop running down its length, faster and faster, until the tip flips over and cracks: a white pop, a ring of air, sparks and a puff of smoke. |

### Impacts (11)

| Effect ID | Nimi | Koko (px) | Kesto | Loop | Kuvaus |
|---|---|---:|---:|:---:|---|
| `impacts/blunt-hit` | Blunt hit | 128×88 | 0.9s | — | A heavy, soft thud: a white-hot lumpy blob cools to cream in a warm pool of light, inked wedges jab out and snap back, a squashed ring of dust puffs swells and drifts, clods drop. |
| `impacts/bullet-impact` | Bullet impact | 152×100 | 1.4s | — | A bullet hits a wall on the right: a hot half-star, sparks sprayed back in a cone, a puff of grit, chips that fall and bounce, a pock mark cooling to soot. |
| `impacts/crit-hit` | Critical hit | 216×136 | 0.9s | — | A critical hit: a jagged starburst slams in white and overshoots, a ring breaks into flying arcs, sparks streak off, shards tumble to the floor under a big flare. |
| `impacts/ground-slam` | Ground slam | 288×208 | 3.2s | — | Something lands hard: the floor flashes and cracks, two crescent shock waves race out along it, a dust wave and a tall dust cloud rise, rocks erupt, bounce and settle. |
| `impacts/heavy-landing` | Heavy landing | 176×80 | 1.6s | — | A character lands hard: the floor dents and cracks under their feet, two rings of dust roll out along the floor one after the other, and pebbles hop away. |
| `impacts/hit-flash` | Hit flash | 80×64 | 0.5s | — | The character takes damage: a white frame, then their own colors flushed red and blinking white, cooling off, while comic hit lines jab in at them. |
| `impacts/hit-spark` | Hit spark | 136×80 | 0.5s | — | The everyday hit: a sharp, lopsided cross flare with one long ray along the blow round a white diamond core, then a cone of sparks and hot chips that fall and bounce. |
| `impacts/impact-frame` | Impact frame | 320×180 | 0.3s | — | An anime impact: two frames of white with black burst lines rushing at the hit, two frames inverted, then the lines pull out past the edges and vanish. |
| `impacts/parry` | Parry | 200×112 | 1s | — | Two blades clash: their edges flash in an X, a white four-point star rings out, a ring breaks into arcs and a fan of gold sparks sprays up and rains down. |
| `impacts/ricochet` | Ricochet | 232×84 | 1.1s | — | A tracer streaks down onto the floor, glances off with a white-hot star and skips away at an angle, leaving a glowing skid while sparks skitter along the ground. |
| `impacts/shield-block` | Shield block | 148×104 | 1.1s | — | A blow is caught on a half-dome of energy in front of the character: its diamond lattice flashes, a ripple runs over it, sparks glance off, then it blinks out cell by cell. |

### Projectiles (13)

| Effect ID | Nimi | Koko (px) | Kesto | Loop | Kuvaus |
|---|---|---:|---:|:---:|---|
| `projectiles/arrow` | Arrow | 112×32 | 0.6s | ✓ | An arrow in flight: a steel broadhead catching the light, a wooden shaft, fletching fluttering in the wind, streaks of air peeling off its head and swirling off its feathers. |
| `projectiles/bullet-tracer` | Bullet tracer | 200×40 | 0.6s | ✓ | A white-hot slug tearing along, its tracer burning behind it in a long streak that sputters and cools from white through gold to red, shedding sparks and a thread of smoke. |
| `projectiles/cannonball` | Cannon shot | 208×116 | 3.8s | — | A cannon fires from a muzzle `height` px above the floor (the origin): a white flash, a tongue of flame, the ball arcing off trailing smoke, a big gunsmoke cloud rolling out. |
| `projectiles/energy-disc` | Energy disc | 120×52 | 0.5s | ✓ | A sawblade of crackling energy spinning flat out as it flies: hooked teeth bright on their leading edges, a white hub, spiral arms churning, sparks flung off the teeth. |
| `projectiles/flare` | Signal flare | 152×232 | 5s | — | A signal flare streaks up off the ground trailing sparks and smoke, bursts, and hangs as a pulsing red star that drips sparks under its own red-lit smoke, then gutters out. |
| `projectiles/homing-missile` | Homing missile | 248×140 | 3.8s | — | A missile kicks off, arcs up, rolls over and dives onto its target (the origin), its smoke trail left hanging in the air, and hits in a fiery blast of flame, sparks and rocks. |
| `projectiles/laser-bolt` | Laser bolt | 128×32 | 0.5s | ✓ | A red laser bolt: a white-hot core in a rounded head, red bands tapering back, pulses racing down it, a tail that shimmers apart into wavering dashes. |
| `projectiles/magic-missile` | Magic missile | 208×112 | 1.9s | — | Motes gather into an arcane orb at a hand `height` px above the floor (the origin); it weaves to its target trailing a twisting ribbon and bursts into a star of light. |
| `projectiles/muzzle-pistol` | Pistol shot | 96×72 | 1.8s | — | One pistol shot from a muzzle `height` px above the floor (the origin): a spiky white-cored flash, sparks, a curl of smoke hooking up and back, a casing that bounces and settles. |
| `projectiles/muzzle-shotgun` | Shotgun blast | 160×88 | 3.2s | — | A shotgun blast from a muzzle `height` px above the floor (the origin): a wide ragged fan of flame, pellet streaks, a heavy rolling smoke cloud, a red shell kicked out on the pump. |
| `projectiles/muzzle-smg` | SMG burst | 112×72 | 1s | ✓ | Sustained fire at twelve rounds a second: each shot a different spiky flash with a white core, sparks, smoke wisps piling up and drifting, brass casings bouncing on the floor. |
| `projectiles/plasma-shot` | Plasma shot | 144×60 | 0.8s | ✓ | A glowing plasma blob: hot knots churning in its core, a corona crackling over its skin, its tail necking into droplets that tear off, cool and wink out behind. |
| `projectiles/rocket` | Rocket | 288×76 | 1.2s | ✓ | A steel rocket roars along: a flickering jet with shock diamonds and a white-hot nozzle, a thick billowing smoke trail lit by the flame, sparks shed behind. |

### Spawn & death (10)

| Effect ID | Nimi | Koko (px) | Kesto | Loop | Kuvaus |
|---|---|---:|---:|:---:|---|
| `spawn/coin-drop` | Coin drop | 160×88 | 3s | — | An enemy goes up in a soft poof and gold coins spin out of it, bounce with a glint on each hit, settle on the floor, twinkle, and wink out one by one. |
| `spawn/disintegrate` | Disintegrate | 176×100 | 3.4s | — | The character crackles with light, flashes white, then peels away from the head down: each pixel flares white-hot and streams off on the wind as a cooling mote of light. |
| `spawn/dissolve-burn` | Dissolve burn | 96×112 | 3.6s | — | An ember seam lights at the feet and climbs the body: above it the body scorches and smoulders, at it flames lick up, below it there's only falling ash, embers and smoke. |
| `spawn/egg-hatch` | Egg hatch | 120×96 | 3.1s | — | A speckled egg rocks three times, each rock cracking it further with warm light leaking out, then pops: light pours out of the opening and lit shell halves tumble away. |
| `spawn/poof` | Poof | 112×92 | 1.6s | — | A cartoon death poof: a white pop, a ring of soft round smoke balls bursting out between speed lines, little stars spinning off, and the cloud lifting and thinning away. |
| `spawn/respawn-beam` | Respawn beam | 128×150 | 2.5s | — | A guide line drops, a pillar of light slams onto the spot, and a scan bar climbs from the feet writing the character back in row by row, white-hot lines cooling to its colors. |
| `spawn/shatter-death` | Shatter death | 168×96 | 3.3s | — | Frost races up the body and seals it in faceted ice, a glint sweeps it, cracks spread from the chest, then it bursts into its own facets that tumble, bounce and melt. |
| `spawn/soul-rise` | Soul rise | 96×140 | 3.2s | — | The body's outline flares and dims, then a pale glowing copy of it lifts out, stretching as its legs melt into a rippling wisp, shedding motes until it thins into light. |
| `spawn/spawn-portal` | Spawn portal | 208×150 | 3.8s | — | A rift tears open on the floor and swirls, belches violet smoke and sparks, spits a fountain of wisps up out of itself, then twists shut with a pop. |
| `spawn/summon-rise` | Summon rise | 176×116 | 4.6s | — | A rune circle burns into the floor, the ground bursts, and a horned brute heaves up out of it through dust and rubble, lit from below, until its eyes flare. |

### Arcane (12)

| Effect ID | Nimi | Koko (px) | Kesto | Loop | Kuvaus |
|---|---|---:|---:|:---:|---|
| `arcane/arcane-beam` | Arcane beam | 264×100 | 1.2s | ✓ | A beam fires right from the hand: a white core, strands twisting round it, pulses running down it, a flaring source and an end that sprays sparks. |
| `arcane/arcane-missiles` | Arcane missiles | 240×116 | 1.75s | — | A volley of violet bolts fans out of the hand, curls round on twisting ribbons and pops on the target one after another. |
| `arcane/arcane-orb` | Arcane orb | 136×112 | 2.4s | ✓ | A floating orb of smoky violet glass with a swirl turning round a white-hot heart, two tilted rings of light orbiting behind and in front. |
| `arcane/blink-in` | Blink in | 136×96 | 1.4s | — | Glittering bits spiral in to a point of light that opens into a line, then into a white silhouette that cools into the caster. |
| `arcane/blink-out` | Blink out | 136×96 | 1.6s | — | The caster crackles with gathering light, flashes white, squeezes into a line of light that collapses and pops away in sparks. |
| `arcane/magic-circle-cast` | Magic circle cast | 200×220 | 3.9s | — | A circle draws itself on the floor, runes ignite one by one, it flashes, and a column of light fires up and breaks apart into glints. |
| `arcane/mana-burst` | Mana burst | 208×150 | 1.8s | — | Energy rushes into a point and blows out in a white flash and rings, flinging glowing runes that flare and pop into sparks one after another. |
| `arcane/portal` | Portal | 152×116 | 2.4s | ✓ | An upright rift: fibrous spiral arms wind down into the dark, a lit rim wobbles, motes and streaks are pulled in, the floor glows. |
| `arcane/rune-circle` | Rune circle | 136×100 | 4s | ✓ | A rune circle turns on the floor in perspective: a carousel of runes lit by chasing light, a turning square, ticks, motes rising off it. |
| `arcane/spell-charge` | Spell charge | 120×86 | 1.6s | ✓ | Energy gathers in the caster's hand: streaks and motes spiral in, rings collapse into a swelling orb that crackles with arcs, ready to fire. |
| `arcane/star-fall` | Star fall | 232×172 | 2.5s | — | Stars streak down on long trails across an area, each landing with a white flash, a ring across the floor and a kick of sparks. |
| `arcane/time-stop` | Time stop | 196×136 | 3.6s | — | A clock face springs open, ticks slower and slower, freezes drained of colour, cracks, then shatters into falling shards. |

### Holy (10)

| Effect ID | Nimi | Koko (px) | Kesto | Loop | Kuvaus |
|---|---|---:|---:|:---:|---|
| `holy/blessing` | Blessing | 80×128 | 3s | ✓ | A soft cone of light rests on the character from above; sparkles drift down through it, twinkling, and wink out where they land on the head and shoulders. |
| `holy/divine-shield` | Divine shield | 88×84 | 2.4s | ✓ | A bubble of gold light round the character: a bright rim and a thin gold film, meridians turning like a slow globe, a sheen sweeping across and sparkles winking on it. |
| `holy/feather-burst` | Feather burst | 160×160 | 3s | — | A white puff pops and throws feathers that brake hard, then rock from side to side as they sink and fade, with down drifting after them. |
| `holy/halo` | Halo | 56×80 | 2s | ✓ | A ring of gold light floats over the head with a glint running round it; fine dust sifts down from it and the hair catches its light. |
| `holy/heal` | Heal | 80×104 | 1.9s | — | Petals of light bloom under the feet, a hoop of light rises up the body restoring its colour and leaving sparkles, and motes spiral up and pop into tiny hearts. |
| `holy/heal-aoe` | Healing ring | 256×136 | 2.9s | — | A seed of green light sinks into the floor and a soft ring rolls out from it; the floor glows where it passes and plus signs sprout and float up. |
| `holy/holy-pillar` | Holy pillar | 192×232 | 3.5s | — | Light breaks through from above: a sun opens at the top and a fan of shafts converges on the mark, pulsing, while a sigil burns on the floor; then the fan folds shut. |
| `holy/resurrection` | Resurrection | 192×160 | 4.8s | — | Light pours down on the fallen and life climbs back up the body; wings of light unfold, a halo forms, one great wingbeat, then the wings scatter into feathers. |
| `holy/smite` | Smite | 224×176 | 2.8s | — | A glint marks the spot, then a bolt of light drops like a hammer: a white flash, a shockwave over the floor, stone chips flying and cracks that glow and cool. |
| `holy/sunburst` | Sunburst | 128×128 | 4s | ✓ | A white-hot core in a gold corona; long and short rays turn slowly round it, breathing, with glints running out along them that wink at the tips. |

### Shadow (12)

| Effect ID | Nimi | Koko (px) | Kesto | Loop | Kuvaus |
|---|---|---:|---:|:---:|---|
| `shadow/black-hole` | Black hole | 184×132 | 4s | ✓ | A tilted disk of banded rings turns round a black hole, its far side bent up over the top and under the bottom; debris spirals in, stretches and is swallowed. |
| `shadow/curse` | Curse | 112×124 | 3.4s | — | Wisps gather over the head, a skull stamps down with a flash, its eyes burn as the curse floods the body violet, then it cracks and crumbles. |
| `shadow/dark-explosion` | Dark explosion | 280×248 | 3.8s | — | Motes swirl into a pulsing core, a black star cuts across a violet-white flash, and a black sphere burns at the rim, throws lit shards and smoke, then collapses. |
| `shadow/eclipse` | Eclipse | 160×144 | 4s | ✓ | A black moon over the sun: a breathing pearl corona with long streamers, a thin white rim, and one diamond bead blazing on its edge. |
| `shadow/grasping-hands` | Grasping hands | 200×116 | 3.1s | — | Shadow arms burst up out of a dark pool with a splash, clench their hands into claws, strain, and are dragged back under, fingers clawing at the air. |
| `shadow/hex-sigil` | Hex sigil | 168×128 | 4.2s | — | A burning pen traces a cursed sigil in the air, its glyphs pop in one by one, then it flares white and crumbles into falling embers. |
| `shadow/life-steal` | Life steal | 184×100 | 2.2s | — | A target on the right is struck and bleeds red orbs; they hang a moment, then whip home as comet streaks and flood the caster crimson. |
| `shadow/necro-skulls` | Necro skulls | 136×116 | 3s | ✓ | Spectral skulls circle a cold green flame on a tilted orbit, passing behind and before it, eyes lit, trailing curls of ghost smoke. |
| `shadow/shadow-flames` | Shadow flames | 104×112 | 2.4s | ✓ | Inside-out fire on the floor: a black heart wrapped in violet flame with pale skin and tips, shedding embers and dark smoke. |
| `shadow/shadow-tendrils` | Shadow tendrils | 208×130 | 3.2s | — | A dark pool opens on the floor; tentacles with lit rims and hooked tips lash up out of it with a splash, writhe, and sink back as it closes. |
| `shadow/soul-drain` | Soul drain | 208×120 | 3.2s | ✓ | Pale souls are torn loose on the right and dragged down a funnel of streaks into a black crystal vessel, which flares violet as each one lands. |
| `shadow/void-orb` | Void orb | 168×160 | 3.2s | ✓ | A black orb hangs in the air, a pale rim crawling round it; a dark vortex winds into it, motes and streaks are pulled in, and light bends round its edge. |

### Status (13)

| Effect ID | Nimi | Koko (px) | Kesto | Loop | Kuvaus |
|---|---|---:|---:|:---:|---|
| `status/bleeding` | Bleeding | 60×56 | 2.4s | ✓ | Bleeding out: beads swell at three wounds, run, let go and fall to spatter into a glossy pool that ripples; each heartbeat spurts a little and flashes the body red. |
| `status/burning` | Burning | 72×80 | 1.2s | ✓ | Burning over time: small flames lick from four hot spots, trailing sparks and thin smoke; every 0.6 s they flare, the body flashes white then orange, scorch marks spread. |
| `status/charmed` | Charmed | 60×76 | 2.4s | ✓ | Smitten: a big heart beats over the head, throwing a ring and a flush of light with every beat, little hearts float up, the eyes go pink and the cheeks blush. |
| `status/confused` | Confused | 60×78 | 2.4s | ✓ | Head in a spin: a glowing spiral whirls over the head, question marks pop up round it and bob, the eyes dart left and right. |
| `status/cursed` | Cursed | 64×84 | 2.4s | ✓ | Hexed: violet smoke rises off the body in winding trails, a dark stain creeps up from the feet with a glowing edge, the eyes burn, a skull glitches in overhead. |
| `status/frozen` | Frozen | 72×64 | 2s | ✓ | Chilled to the bone: frost ferns creep over the body, icicles hang from chin, hands and hair and drip, breath steams, snow settles, a shiver every second, frost spreads underfoot. |
| `status/haste` | Haste | 100×56 | 1.2s | ✓ | Sped up: striped after-images stream out behind, speed lines whip past, dust kicks off the heels and the leading edge catches the wind. Faces right. |
| `status/petrified` | Petrified | 120×74 | 3.8s | — | Turned to stone: grey creeps up from the feet behind a crackling edge that spits grit, the statue holds, cracks run through it, and it bursts into tumbling chunks and dust. |
| `status/poisoned` | Poisoned | 72×64 | 1.6s | ✓ | Sick to the bone: green rolls up the body in waves, dark veins creep from a wound, toxic sweat drips and hisses; every 0.8 s it wobbles, blisters pop and a ring pulses out. |
| `status/rage` | Rage | 80×80 | 1.2s | ✓ | Seething: the body judders on every heartbeat, an anger mark throbs at the temple, eyes burn, steam jets off the head, stress lines flash out and the floor cracks hot underfoot. |
| `status/sleep` | Sleep | 60×82 | 2.4s | ✓ | Fast asleep: eyes shut, soft outlined Zs float up off the head one after another, swaying and growing as they rise, dream motes drift, a slow breathing glow. |
| `status/slowed` | Slowed | 64×76 | 2.4s | ✓ | Dragged through time: a glassy clock dial behind the head ticks round in heavy steps, flashing with each, while drops sink in slow motion and spread slow rings. |
| `status/stunned` | Stunned | 60×64 | 2s | ✓ | Seeing stars: three spinning stars and two little birds circle the head on a tilted ring, ducking behind it and sweeping round in front, trailing glitter. |

### Nature (13)

| Effect ID | Nimi | Koko (px) | Kesto | Loop | Kuvaus |
|---|---|---:|---:|:---:|---|
| `nature/acid-splash` | Acid splash | 184×116 | 2.8s | — | A gob of acid bursts into a crown and spatters; it eats a glowing, smoking pit into the floor and boils down into it, spitting bright beads, pale steam curling off. |
| `nature/boulder` | Boulder | 264×120 | 2.3s | — | A spinning boulder arcs right shedding dust and pebbles, smashes into the floor in a white flash and bursts into tumbling chunks, gravel and rolling dust. |
| `nature/earth-spike` | Earth spike | 272×150 | 3.4s | — | The floor cracks with light and heaves, a faceted stone spike rams up with two side shards in a burst of chips, grit and dust; rubble rains, then it splits and crumbles. |
| `nature/healing-bloom` | Healing bloom | 124×120 | 3.3s | — | A sprout pushes up and unfurls, a bud swells and opens round a glowing golden heart in a flare of healing light; its petals lift away one by one as motes. |
| `nature/leaf-storm` | Leaf storm | 112×104 | 2.4s | ✓ | Leaves tumble up a rising spiral round the character, passing behind and in front, turning and flipping, wrapped in bright bands of wind; litter swirls at their feet. |
| `nature/poison-cloud` | Poison cloud | 256×100 | 4s | ✓ | A miasma hugging the floor: ragged sheets of gas lit yellow-green from within, fading to violet, creep out in tongues that curl over at their tips; plumes twist up as ribbons. |
| `nature/quake` | Quake | 288×104 | 3.1s | — | The ground jolts three times: a rift tears out along the floor glowing deep inside, slabs of floor heave up and drop back askew, pebbles hop and dust bursts out of the split. |
| `nature/root-snare` | Root snare | 128×96 | 2.7s | — | The floor cracks and roots burst up round the character, spiralling round its legs; they cinch tight with a snap, hold, then crack and crumble into bark and dust. |
| `nature/spore-burst` | Spore burst | 212×132 | 3.2s | — | A toadstool pushes up, swells and trembles as its gills glow, then squashes and puffs a lumpy cloud of glowing spores that billows up and drifts down twinkling. |
| `nature/thorns` | Thorns | 232×92 | 2.4s | — | A seam races along the floor and hooked thorns punch up out of it one after another, each bigger than the last, in bursts of dirt and green light; they hold, then sink. |
| `nature/tornado` | Tornado | 196×168 | 2s | ✓ | A snaking funnel of spinning wind bands under a flared, churning top that flickers with lightning; leaves and debris whirl round it front and back, dust boils at its foot. |
| `nature/toxic-puddle` | Toxic puddle | 176×100 | 4s | ✓ | Black tar lit from inside by chartreuse veins and a glowing rim, an oily sheen drifting on it; glossy bubbles dome, stretch and pop, vapour curls up in fraying ribbons. |
| `nature/vine-whip` | Vine whip | 216×128 | 1.4s | — | A thorny vine bursts from the floor, rears back coiled, then lashes out right in a whip crack that sprays sap and tears off leaves, before sliding back into the ground. |

### Weather (12)

| Effect ID | Nimi | Koko (px) | Kesto | Loop | Kuvaus |
|---|---|---:|---:|:---:|---|
| `weather/aurora` | Aurora | 320×180 | 12s | ✓ | Rippling curtains of green-to-violet light over a starfield: folding hems burn bright, rays shimmer up into violet, and the whole sky slowly breathes. |
| `weather/blizzard` | Blizzard | 320×180 | 8s | ✓ | Snow driven almost flat by a gale: streaks at three depths race past, gusts throw translucent sheets of snow across the sky and spindrift streams off the drifts. |
| `weather/cherry-blossoms` | Cherry blossoms | 320×180 | 10s | ✓ | Pink petals flutter down on a spring breeze, tumbling in little spirals and flashing as they catch the light, with a few whole blossoms spinning among them. |
| `weather/clouds` | Clouds | 320×180 | 12s | ✓ | Layers of clouds drift past a bright moon at night: silver-lit tops, dark bellies, edges that flare where they cross the moon, forming and thinning as they go. |
| `weather/falling-leaves` | Falling leaves | 320×180 | 10s | ✓ | Autumn leaves swing down through the air, tilting and flipping to show their pale backs, ride a gust, land flat in the litter and fade. |
| `weather/fireflies` | Fireflies | 320×180 | 12s | ✓ | Fireflies wander over a meadow at night, each glowing up and fading on its own rhythm, trailing light and lighting the grass tips beneath them. |
| `weather/fog` | Fog | 320×180 | 12s | ✓ | Slow banks of moonlit fog at three depths drift past each other, crests catching the light, while thin streaks of mist slide by in front. |
| `weather/god-rays` | God rays | 320×180 | 10s | ✓ | Shafts of light slant down from high on the left, breathing and swaying, pooling on the floor, as drifting dust motes light up whenever they cross a beam. |
| `weather/rain` | Rain | 320×180 | 8s | ✓ | Slanted rain at four depths: far drops fade into the dark, near ones glint and splash, drops ring the puddles and a low mist drifts over the wet floor. |
| `weather/shooting-stars` | Shooting stars | 320×180 | 10s | ✓ | Meteors burn across a starry sky, white heads trailing gold and rose; the big ones flare and break up, and each leaves a glowing train that twists and fades. |
| `weather/snow` | Snow | 320×180 | 12s | ✓ | Snow at three depths in a gusty breeze: far specks, drifting flakes, big near crystals that spin and glow; they settle on a sparkling drift and melt away. |
| `weather/storm` | Storm | 320×180 | 10s | ✓ | Driving rain at two depths under a churning cloud deck; a forked bolt strikes in a double flash that lights the sky and the rain, then sheet lightning glows in the clouds. |

### UI (12)

| Effect ID | Nimi | Koko (px) | Kesto | Loop | Kuvaus |
|---|---|---:|---:|:---:|---|
| `ui/achievement` | Achievement | 220×72 | 2.4s | — | A toast slides in on speed lines and settles; a gold medal pops onto it in a burst of sparkles, a shine sweeps the whole toast, then it slides away. |
| `ui/coin-collect` | Coin collect | 176×116 | 2.45s | — | A coin bursts into a fountain of spinning coins that hang, then zip one by one into a HUD counter that pops and ticks up, glints and folds away. |
| `ui/combo-counter` | Combo counter | 208×100 | 1.45s | — | x5 COMBO rockets in on streaming speed lines, smearing, and slams to a stop: a white flash, a ring, sparks; it pulses while a timer bar drains, then whooshes out. |
| `ui/confetti` | Confetti | 200×140 | 3.4s | — | Two party poppers bang one after the other: paper bits and curly streamers burst out, stall, then tumble and flutter down, flipping, and settle on the floor. |
| `ui/countdown` | Countdown | 152×136 | 3.1s | — | 3, 2, 1 slam into a timer ring that drains like a burning fuse, throwing sparks; then GO! bursts out as the ring blows into a shockwave with rays. |
| `ui/crit-number` | Crit number | 152×120 | 1.5s | — | CRIT 128! slams in huge and white over a jagged starburst with a hard shake and speed lines, cools to fire, holds with a shine, then pops into sparks. |
| `ui/damage-number` | Damage number | 76×68 | 1.05s | — | A red -27 punches out of a hit spark, white for a frame, arcs up, lands with a squash and a little hop, then fades as it lifts away. |
| `ui/exclamation` | Exclamation | 84×104 | 1.4s | — | A bold ! springs up off the hero's head, stretching as it shoots up and squashing as it lands; surprise ticks flick out, it wobbles, then pops away. |
| `ui/health-bar-hit` | Health bar hit | 160×64 | 2s | — | A segmented health bar takes a hit: it jolts and dips, the lost chunk flashes white and sheds chips, holds, then drains away behind a sparking edge. |
| `ui/heart-lost` | Heart lost | 96×88 | 1.5s | — | A HUD heart is hit: it flashes white and jolts, a crack runs down it, it splits into two halves that tumble away, leaving an empty socket that fades. |
| `ui/level-up` | Level up | 176×138 | 3.2s | — | Gold gathers at the feet and bursts up as a pillar of light round the hero; rings climb it, LEVEL UP! drops in letter by letter, a shine sweeps it, sparkles twinkle. |
| `ui/quest-complete` | Quest complete | 204×92 | 2.6s | — | A stitched ribbon unrolls from the middle, QUEST COMPLETE types on letter by letter, a gold seal stamps down and ticks, stars pop; then it all rolls away. |

### Pickups (11)

| Effect ID | Nimi | Koko (px) | Kesto | Loop | Kuvaus |
|---|---|---:|---:|:---:|---|
| `pickups/chest-open` | Chest open | 176×112 | 4.6s | — | A banded chest rattles with gold light leaking from its seam, the lid kicks open, rays fan up, and coins and gems arc out, bounce, glint and get collected. |
| `pickups/coin-spin` | Coin spin | 56×56 | 1.6s | ✓ | A thick gold coin turning on its edge: an embossed star face, a reeded rim showing as it goes edge-on, a flash sweeping the face, bobbing over its shadow. |
| `pickups/collect-burst` | Collect burst | 112×108 | 1.35s | — | The moment of pickup: a white flash and a cross of light, a thin ring snapping out ahead of a softer one, twinkles thrown wide on curving paths that brake, hang and wink out. |
| `pickups/crystal-shard` | Crystal shard | 64×76 | 3.2s | ✓ | A broken amber shard hovers and sways: chipped uneven faces, its top sheared off, light pulsing up through glowing cracks and flaring out of the break; splinters orbit it. |
| `pickups/gem-spin` | Gem spin | 64×64 | 2.4s | ✓ | A brilliant-cut ruby turning on its axis: real facets catch the light in turn, flashes roll over the crown, refracted light slides across the floor, sparkles wink round it. |
| `pickups/heart-pickup` | Heart pickup | 56×60 | 1.2s | ✓ | A plump glossy heart hovering over its shadow beats lub-dub: a big squash and stretch, a smaller echo, light and a thin ring pulsing out, tiny hearts drifting off. |
| `pickups/key-glint` | Key glint | 72×60 | 2s | ✓ | An ornate silver key hovering and rocking; a glint runs from its bow down the shaft to the teeth and bursts off the tip as falling sparks. |
| `pickups/loot-beam` | Loot beam | 96×176 | 2.4s | ✓ | A dropped sword in a tall pillar of rarity light: a white core thinning to the sky, rings pulsing across the floor, motes streaming up, a glint racing up the shaft. |
| `pickups/potion` | Potion | 56×72 | 2.4s | ✓ | A round glass flask of glowing brew rocks in the air: the brew sloshes behind the rock, bubbles rise and pop, light glows through the glass, wisps curl off the cork. |
| `pickups/power-star` | Power star | 88×84 | 1.6s | ✓ | A fat bevelled star rocks side to side and swells on each beat, rays of light turning slowly behind it, sparks spinning off its points. |
| `pickups/xp-orb` | XP orb | 72×56 | 1.8s | ✓ | A small glowing orb races a figure-eight, a comet tail tapering behind it along its path, flecks shed from the tail winking out, its light following it over the floor. |

### Transitions (10)

| Effect ID | Nimi | Koko (px) | Kesto | Loop | Kuvaus |
|---|---|---:|---:|:---:|---|
| `transitions/blinds` | Blinds | 320×180 | 2s | — | Slats catch the light edge-on, then tilt shut top to bottom, lit rims glinting as warm light squeezes through the closing gaps with dust in it; then they tilt open and fade. |
| `transitions/burn-away` | Burn away | 320×180 | 3s | — | The screen burns in from its edges behind a ragged ember line of licking flames, embers and smoke; then the black smoulders and burns open from the middle. |
| `transitions/crt-off` | CRT off | 320×180 | 2s | — | The picture squeezes into a white-hot glowing line, the line into a dot that lingers as a fading afterglow; then it switches back on, dot to line to picture, with a warm-up glow. |
| `transitions/diamond-wipe` | Diamond wipe | 320×180 | 2s | — | A wave of faceted diamonds swells across the screen, rims bright and ridges lit, cooling to black as they lock; then they rise as gems again and shrink away with glints. |
| `transitions/glitch-wipe` | Glitch wipe | 320×180 | 1.8s | — | Torn bands of black stutter across the screen, freezing and jerking back, their ragged edges split into magenta and cyan ghosts spitting data slivers; then they tear on through. |
| `transitions/iris` | Iris | 320×180 | 2.2s | — | A lit iris closes onto a warm spotlight where dust drifts, holds as its rim twinkles, snaps shut into a glint, then pops open from a flash with a white-hot rim throwing sparks. |
| `transitions/pixel-dissolve` | Pixel dissolve | 320×180 | 2.2s | — | Clumps of blocks wink in, each drawn in a white outline that fills black and cools, with glints; then they wink out, outlines collapsing, the last small ones sparkling away. |
| `transitions/shatter-wipe` | Shatter wipe | 320×180 | 2.8s | — | A dark glass pane drops over the screen and bounces; cracks race out from an impact with a flash, then it bursts into tumbling glass shards with lit edges that fall away. |
| `transitions/slash-wipe` | Slash wipe | 320×180 | 1.7s | — | A white-hot blade edge slices across the screen, light ahead of it and sparks spraying back over the cover; a second cut flashes through and the cover splits apart. |
| `transitions/star-iris` | Star iris | 320×180 | 2.2s | — | A five-point star iris spins shut on the middle of the screen, its gold rim lit and its tips twinkling and shedding motes; it closes on a glint and spins open again from a flash. |

### Critters (12)

| Effect ID | Nimi | Koko (px) | Kesto | Loop | Kuvaus |
|---|---|---:|---:|:---:|---|
| `critters/bat` | Bat | 112×80 | 2.4s | ✓ | A bat flaps in four snappy wing frames along a figure-eight, its body lifting on each downbeat, moonlight on its wing bones, red eyes glowing and glinting. |
| `critters/bird` | Bird | 112×80 | 2.4s | ✓ | A songbird flies in place: bursts of wingbeats that lift its body on each downstroke, a glide on spread wings, its tail fanning, a loose feather drifting away. |
| `critters/butterfly` | Butterfly | 128×88 | 3.2s | ✓ | An iridescent butterfly wanders a loop in bursts of quick wingbeats and open-winged glides, its veined, spotted wings shedding a twinkling trail of glowing dust. |
| `critters/eyeball` | Eyeball | 96×108 | 3.2s | ✓ | A bloodshot eyeball floats in its fleshy lids: its glowing iris snaps from one look to the next, it blinks, and its nerve sways behind it as it bobs. |
| `critters/fish-school` | Fish school | 136×80 | 4.8s | ✓ | A school of fish holds station in two depth rows: bodies wag into swinging tails, one darts ahead now and then, bubbles rise and caustic light ripples over them. |
| `critters/flying-skull` | Flying skull | 96×132 | 2.4s | ✓ | A cracked bone skull bobs in the air, jaw chattering, eyes burning, a fire roaring off its crown that sheds flame puffs, embers and smoke and throws warm light. |
| `critters/frog` | Frog | 112×88 | 2.6s | ✓ | A frog puffs its throat, blinks, crouches and leaps to snap a buzzing fly out of the air, then lands with a squash and a puff of dust, gulps and settles. |
| `critters/ghost` | Ghost | 96×100 | 2.4s | ✓ | A sheet ghost bobs over the floor: its scalloped hem ripples and trails its drift, little arms flutter, it glances about and blinks, motes trickle off its hem. |
| `critters/jellyfish` | Jellyfish | 96×120 | 3.2s | ✓ | A see-through jellyfish pulses: its bell squeezes to shove it up and relaxes as it sinks, frilled arms and long tentacles trailing, a glow inside, bubbles drifting by. |
| `critters/slime` | Slime | 112×88 | 1.8s | ✓ | A glossy slime hops in place: it squashes to wind up, stretches into the jump, rounds out in the air, splats down flinging droplets that creep back, then wobbles and blinks. |
| `critters/snake` | Snake | 136×56 | 2.4s | ✓ | A snake slithers along the floor, head raised: humps rise and roll back down its patterned body to the tail, dust puffs where it touches down, its forked tongue flicks. |
| `critters/wisp` | Wisp | 128×104 | 3.2s | ✓ | A will-o'-the-wisp loops a figure-eight over the floor: a little soul-flame with a face, its flame tail licking up and streaming behind, shedding puffs and sparks. |

### Pirstalen oma mukautettu efekti

| Effect ID | Nimi | Koko (px) | Kesto | Loop | Kuvaus |
|---|---|---:|---:|:---:|---|
| `fire/card-flames` | Card Flames | 96×132 | 1.6s | ✓ | Kortin reunojen ympärillä palavat pikseliliekit (`vendor/pixelfx/fx/fire/card-flames.js`). |
