# Pirstale (E-Girl Card Raid)

Pirstale on Three.js-korttipeli ja OBS-raidipöytä enintään 12 pelaajalle. Julkaistussa bossikierrossa ovat Iki-Turso ja Varjolukki. Kalma ja Minotaurus ovat kokeiltavissa esikatseluissaan.

[Käyttö- ja julkaisuohje](OHJE.md) · [Bossit ja areenat](docs/areenat-ja-bossit.md) · [Peli- ja designwiki](docs/game-wiki/README.md) · [Kaksintaistelut ja tuloslistat](docs/game-wiki/kaksintaistelu.md) · [Kehittäjän ohjeet](AGENTS.md)

## Käynnistä ja yhdistä OBS:ään

1. Avaa projektikansiossa `KAYNNISTA-KORTTIPAJA.cmd`. Se käynnistää palvelimen ja avaa korttipajan oletusselaimeen. Asenna tarvittaessa Node.js 22.12 tai uudempi.
2. Pidä käynnistysikkuna auki OBS-käytön ajan. Voit käynnistää palvelimen myös PowerShellissä komennolla `node serve-overlay.mjs`.
3. Lisää OBS:ssä **Selain / Browser Source** videon päälle. Syötä URL `http://127.0.0.1:4173/overlay?obs=1` ja aseta leveydeksi **1920** ja korkeudeksi **1080**, tai käytä oman OBS-pohjasi kokoa. Voit kääntää kortin OBS:ssä valitsemalla selainlähteen pikavalikosta **Interact** ja klikkaamalla korttia.
4. Avaa selaimessa [esikatselu](http://127.0.0.1:4173/overlay?preview=1), jos haluat käyttää kääntöpainiketta tai testata läpinäkyvyyttä kytkettävällä ruututaustalla.

## Testipöytä

Avaa [testipöytä](http://127.0.0.1:4173/overlay). Oikeasta alakulmasta voit kokeilla osumaa, kortin repeämistä, tulipalloa, ultimatea, varustevaihtoa ja vartijan hajoamista. Näillä painikkeilla voi toistaa efektin ja palauttaa pöydän. Testit vaikuttavat vain avoimeen näkymään. OBS-osoite piilottaa ohjaimet.

## Korttipaja

1. Avaa [korttipaja](http://127.0.0.1:4173/viewer). Nyx on oma hahmokorttinsa. Nimimerkin voi jättää tyhjäksi.
2. Valitse asekortti. Kuunsirppi tekee Nyxistä lähitaistelijan, Ketunjousi jousiampujan, Varjosauva taikurin ja Aamunkajo parantajan. Asekortit ovat uudelleenkäytettäviä.
3. Kiinnitä varuste. Kortti yhdistyy Nyxiin ja yksi kappale kuluu kokoelmasta. Varuste vaikuttaa, kunnes samaan paikkaan kiinnitetään uusi kortti. Yhdistelmät päivittävät hahmon tarinaa. Varustekopiot tallentuvat selaimeen. Palvelin tallentaa hahmokohtaisen kokoonpanon ja kunnon.
4. Paina **Lyö kortti pöytään**. Näet vahingon ja vartijan jäljellä olevan elämän korttipajassa. Avaa [3D-pöytä](http://127.0.0.1:4173/overlay?preview=1), niin näet varusteet ja hyökkäyksen. Hahmon tarina näkyy 3D-kortin kääntöpuolella.
5. Avaa aloituspakka tai voita vartija ansaitaksesi lisää pakkoja. Avaaja näkee kaikki kolme korttia. OBS näyttää avausefektin, kun pakasta löytyy Legendary- tai Unique-kortti. Pakkojen saldo tallentuu paikalliselle palvelimelle.

Kortin pohja antaa 10 hyökkäystä ja 3 suojaa. Suoja vähentää vartijan vastaiskun vahinkoa. Nopeus lyhentää animaation palautumista, kriittinen osuma tekee 1,5-kertaisen vahingon ja parantaja palauttaa Nyxin elämää. Vahvin kiinnitetty harvinaisuus määrää reunan ja pinnan. Tavallinen on mattapintainen, legendaarinen kultaholo ja uniikki prisma. Valitse maisema Kortin tausta -valikosta.

Hahmokortti kestää kahdeksan hyökkäystä. Vartijan vastaisku voi kaataa Nyxin aiemmin. HP ja jäljellä olevat käytöt tallentuvat hahmokorttikohtaisesti. Viimeinen isku voi vielä voittaa pakan. Kun kortti hajoaa tai kaatuu, saat painikkeesta uuden varustamattoman Nyxin.

## Hahmopakat

Korttipajassa on aloitushahmopakka ja yksi uusi pakka jokaista aktiivista tuntia kohden. Paikallinen palvelin mittaa ajan näkyvissä olevan avoimen korttipajan 30 sekunnin yhteysviesteistä. Samassa selaimessa avatut rinnakkaiset välilehdet jakavat kertymän. Twitch-katseluhistoria ja chat eivät vielä ole kytkettyinä.

Pakassa on yksi kuudesta valokuvahahmosta. Hahmon oma harvinaisuus, etu- ja jälkiliite sekä mahdollinen kyky arvotaan kerran. Common saa etuliitteen. Muut tasot saavat lisäksi jälkiliitteen. Legendary ja Unique saavat Tähtinovan tai Aamukehän. Nova tehostaa joka kolmatta iskua ja aura kasvattaa hahmon suojaa. Varuste voi nostaa kortin pinnoitteen legendaariseksi tai uniikiksi.

## Splat-mallit

`npm run bake:actors` rakentaa vartijan, avatarin ja varusteet Ink Studion veistoksista sekä vie toimintojen animaatioavaimet. `public/cards/actors` sisältää selaimen tarvitsemat valmiit tiedostot. Tuotantopalvelin ei rakenna malleja käynnistyksessä.

## Kehityspalvelin

```powershell
npm ci
npm run dev
```

Kehitysesikatselu aukeaa osoitteessa [127.0.0.1:5173](http://127.0.0.1:5173). `npm run build` tarkistaa TypeScriptin ja päivittää `dist`-kansion. Koontiversion käynnistys käyttää Node.js:n omia kirjastoja.

| Sijainti | Sisältö |
|---|---|
| `src/overlay/` | Three.js-näkymä, ortografinen kamera, pöytä, vihollinen ja hologrammikortti |
| `src/cards/` | Hahmon rakennus, varustekortit ja taisteluarvot |
| `public/cards/nyx/` | Varusteiden ja hahmon kuvakerrokset sekä keräilykorttien kuvat |
| `docs/combat-effects.md` | Patchin pikseliefektit ja käyttökohteet |

Julkaistu peli käyttää HP705:n Node-API:a ja SQLite-tietokantaa. Katso julkaisu, OBS ja Twitch/Kick-kirjautuminen [käyttöohjeesta](OHJE.md).
