# Pirstale · hehkuva tumma fantasia — korttikuvituksen resepti

Omistajan hyväksymä kuvitustyyli, ei julkaisupäätös. Kun pyydetään korttia ”samalla tyylillä”, käytä **ChatGPT-kuvageneraatiota (Hermes ImageGen / openai-codex)**. Älä korvaa kuvaa koodatulla symbolilla, pelikaappauksella tai koko kortin mockupilla. Hahmon, esineen ja ympäristön on oltava omia tai käyttäjän toimittamia. Pidä tekstit, kehys, HUD ja animaatiot erillään maalauksesta.

## Mallikuvat

| Aihe | Mitä säilytetään |
|---|---|
| [Iki-Turso](../public/cards/boss-art/iki-turso.webp) | Turkoosi varjo ja kuparinen harja vastakkain, aaltojen liike ja pieni majakka mittakaavana. |
| [Varjolukki](../public/cards/boss-art/spider.webp) | Kasvojen siluetti, kylmät kitiinilevyt, kirkas silmäryhmä, taustan pehmeät valot. |
| [KELA](../public/cards/boss-art/kela.webp) | Sama maalausjälki myös huumorissa. Yksi tunnistettava esine ja yksi ilme, ei selittävää tekstiä. |

## Alkuperäinen yhteinen kehote

Seuraava on suoraan [13 alkuperäisestä kehotteesta](boss-art.json). Liitä loppuun yksi alla olevista aiheista. Käytä yhtä kuvaa per generointi. Jos työkalu tukee kuvaviitettä, liitä yksi yllä olevista tyyliviitteeksi, ei kopioitavaksi hahmoksi.

```text
Create a single breathtaking, fully painted landscape 3:2 fantasy illustration for the art window of a premium Finnish tabletop boss card. Full bleed rectangular PAINTING ONLY. Absolutely no card, no border, no UI, no lettering or numerals, no logo, no text, no sigil, no watermark, no icon, no graphic design or split panels. Make this look like a masterfully art-directed dark-fantasy trading card painting, sculptural and colorful with crisp ink-edged shapes and richly textured oil brushwork, deep midnight violet shadows opposed by hot vermilion and gold edge light, selective atmospheric sparks, bold vivid silhouette and a clear character portrait with striking eyes, readable even as a tiny thumbnail. Cinematic low angle three-quarter close-up, dramatic action. Face and upper body dominate the middle 65 percent, eyes near the upper middle well inside the crop. Real environment behind the subject with depth. No photoreal people. Subject:
```

**Täytettävä aihe:** `[who or what] in [place]. [dominant silhouette, material and two identifying details]. [one clear action and its direction]. [cool local colour] against [warm light source]. [one small scale cue in the background]. Keep [recognition feature] fully inside the central crop. `

### Vaihda aihe, säilytä sivellinjälki

- **Sankari:** `A veteran Finnish marsh cartographer in a waxed indigo hood lifting a brass compass toward us. Amber lantern reflection in her eyes. A flooded birch grove recedes into violet mist.`
- **Esine:** korvaa virkkeen osa `a clear character portrait with striking eyes` sanoilla `one unmistakable artifact with a bright focal detail`. Korvaa `Face and upper body ... crop.` lauseella `Show the entire artifact diagonally with breathing room inside the middle 75 percent. No hands, faces or characters.` Aihe: `A cracked moonstone bell, silver filigree and one glowing ember trapped inside. Suspended above a flooded altar. Teal caustics against copper light.`
- **Taito:** vaihda samat hahmolauseet kuvaukseksi `One readable arc of magic with a bright point of contact in the central 65 percent, a clear source, direction and target. No floating symbols.` Aihe: `Frost rolls in a single curling wave over basalt steps, freezing the spray into amber-lit shards as it strikes a stone arch.`
- **Paikka:** vaihda lähikuva ja hahmolauseet kuvaukseksi `Wide establishing shot. A single imposing landmark centered in the middle 65 percent, clear foreground, middle ground and distant haze.` Aihe: `A leaning watchtower built into a glacial cliff, a warm window reflected in a cobalt inlet.`

## Tarkistus ja tallennus

1. Valitse vaakakuva 3:2. Tarkista tulos, älä oleta pikselikokoa mallin nimestä. Vertailujen PNG:t ovat 1536 × 1024. Syvät violetit varjot eivät saa tukkeutua mustaksi, lämmin reunavalo ei saa peittää kasvoja. Taustaan korkeintaan yksi pieni tarinavihje.
2. Tallenna alkuperäinen PNG, lopullinen kehote, palveluntarjoaja ja SHA-256. Bossien lähdekansio on `../Raidistudio-esikatselu/ImageGen/`; älä kirjoita muita kortteja bossiluetteloon.
3. Bossin 466 × 304 kuvaikkunaan tehdään 932 × 608 WebP, Lanczos, rajaus (0.5, 0.4), laatu 91. Katso [tuontiohje](bossisinetit.md). Muilla korteilla sovita niiden omaan kuvaikkunaan venyttämättä.
4. Vertaa ensin pikkukuvana (noin 160 px leveänä) ja sitten oikeassa kortissa. Jos tärkein muoto ei erotu, yksinkertaista taustaa ja korjaa rajaus. Älä leivo tekstilaattaa tai valojuovaa kuvaan. Testaa myös hyökkäys ja repeämä [korttigalleriassa](http://127.0.0.1:5173/overlay/?preview=1&mode=boss-cards).
