# Taisteluefektit

Molemmat näkymät käyttävät paikallisesti [Patchin pixelfx-kirjaston](https://github.com/patch-gg/pixelfx) efektejä. Käytetty lähdeversio on `5294518ce7c72e48b6100a744596e0acf57f2826`.

| Tilanne | Efekti |
|---|---|
| Jousi | projectiles/arrow |
| Varjosauva ja aseeton Nyx | arcane/arcane-orb |
| Kuunsirppi | melee/scythe-reap |
| Aamunkajo | holy/smite |
| Osuma | impacts/hit-spark |
| Tavallinen osuma ja vartijan vastaisku | ui/damage-number |
| Kriittinen osuma | ui/crit-number |

Hyökkäyskuvat on viety alkuperäisellä renderöijällä asetuksilla `--sheet --fps 20 --no-actor`. Läpinäkyvät kuvat ovat kansiossa `public/cards/fx`. Vahinkonumerot piirretään ajon aikana alkuperäisellä pikselirenderöijällä palvelimen laskemasta HP-menetyksestä. MIT-lisenssi ja tekijätiedot ovat projektin `vendor/pixelfx`-kansiossa.

Testipöydän tulipallo käyttää alkuperäistä `fire/fireball`-animaatiota (24 ruutua).
