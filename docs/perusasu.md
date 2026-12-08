# Perusasu · kasvot, hiukset ja varusteet

Perusasun lähtökohta on `public/cards/actors/player-base.splat.gz`. Jokainen splatti sisältää keskipisteen, kolme sädettä, kierron, värin ja peittävyyden. Pelaajan paikallinen +Y osoittaa ylös ja +Z eteen. Käytä samoja metrejä korttipajassa ja raidissa.

## Hahmon luonti pelaajasivulla

Avaa **Taistelu → Hahmo 3D**. Muokkaa aktiivisen hahmokortin mallia, kasvoja, hiuksia, ihonsävyä ja mittasuhteita. Pyöritä esikatselua tai valitse etu-, sivu- ja takakulma. Harjoittelussa voit testata hahmon liikkeitä ja varustettua asetta. **Tallenna hahmo kortille** tallentaa ulkonäön samaan profiiliin kuin kortin varusteet ja kunnon.

Kortin lähetys käyttää tallennettua ulkonäköä. Jonossa olevan kortin ulkonäkö luetaan, kun pelaaja saa paikan pöydästä. Pöydässä jo näkyvä hahmo säilyttää ulkonäön, joka sillä oli pöytään tullessaan.

## Kasvojen vaihto

Korttipajan **Oma raidihahmo → Hahmomalli** sisältää Perusasun ja sen miesversion. **Kasvot** vaihtaa koko päähän kuuluvan splattijoukon. Alkuperäinen pää, naama 2 (Kupari), naama 3 ja miehen kasvot voi valita kummallekin vartalolle. Tallennettavat avaimet ovat `appearance.body`, `appearance.face`, `appearance.hair` ja `appearance.color`. Vanha Perusasu-valinta käyttää alkuperäistä päätä. Sekä paikallinen peli että julkinen julkaisu sisältävät kaikki neljä kasvoa. Vite tarkistaa jokaisen kasvon tiedoston käännösvaiheessa. Jos tallennettu kasvovalinta puuttuu julkaisusta, näkymä käyttää valitun vartalon oletuspäätä.

Kupari ja Naama 3 perustuvat projektin samannimisiin lähde-PLY-tiedostoihin. `scripts/bake-perusasu.py --player <Pelaajahahmo-kansio>` poimii kustakin 4,1 mm:n solusta peittävimmän splatin ja tallentaa sen suunnan ja värin. Miehen pään muoto lasketaan generoidun kuvan ääriviivasta ja sivuprofiilista. Etukuvan väri, poskipäiden ja nenän syvyys sekä erilliset korvat säilyttävät muodon myös sivulta. Referenssi on `scripts/perusasu-male-reference.webp`. Pelkkä `python scripts/bake-perusasu.py` rakentaa miehen pään. Molemmat ajot käyttävät NumPytä ja Pillow’ta.

Miesvartalo käyttää omaa Gaussian splat -mallia, kun `public/cards/actors/perusasu/player-male.splat.gz` sisältyy käännökseen. Muussa tapauksessa peli sovittaa yhteisen Perusasun vartalon mieshahmolle. Molemmat käyttävät samoja hartia-, kyynär- ja rannemerkkejä, kädensijaa ja pelimittakaavaa. Oletuspää tulee mieskasvomallista.

Hahmocreator tallentaa ihonsävyn ja mittasuhteet korttiluonnoksen `appearance.tone`- ja `appearance.shape`-kenttiin. Vartalosäätö vaikuttaa myös sovitettuun asuun. Lepoliike laajentaa rintakehää ja liikuttaa hartioita samassa rytmissä. Jalkojen nivelketju säilyttää tukiasennon.

## Värjäys

Uusien päiden tiedostoissa tunniste 1 merkitsee päätä ja 3 värjättävää hiusta. Alkuperäisessä mallissa otsatukka tunnistetaan myös kasvojen etupuolelta hiusvärin ja hiusrajan avulla. Värjäys säilyttää alkuperäisen valaistusvaihtelun. Testaa luonnollinen, vaalea ja violetti väri edestä sekä kääntämällä hahmo sivulle. Katso erityisesti ohimoita, silmiä ja otsan keskijakausta.

## Sovita varuste pelaajaan

1. Avaa vartalo lepoasennossa. Mittaa vaatteen helman, vyötärön, rintakehän, hartian ja kauluksen korkeus. Muuta vaatekomponenttia pelaajan paikallisissa koordinaateissa. Tarkista jalkapohjan, nivelten ja päälaen korkeudet ennen ja jälkeen.
2. Perusasun Huppari ja Haarniska käyttävät vartalon pintaa vaatteen perustana. Pintaa siirretään uloimmillaan 4 tai 6 mm ulospäin. Hihat käyttävät samoja kyynär- ja käsivarsipainoja kuin niiden alla oleva pinta. Lisää alkuperäisen varustekortin kaulus, huppu tai olkapanssari mitattuun hartiajuureen.
3. Korvat, sarvet ja lasit kiinnitetään pään luuhun 3. Säädä kasvomallikohtainen otsa- ja silmälinja. Siivet seuraavat rintakehää ja häntä lantiota. Aseiden nivelet 20–23 kuuluvat [aseanimaatioille](aseanimaatiot.md).
4. Käytä `fitPerusasu`-tulosta myös korttipajan esikatselussa. Sovitus tehdään ulkonäön vaihtuessa. Animaation aikana päivitetään luumatriisit. Testaa tyhjä käsi, nopea toinen isku, taikasauva ja täysi varustus samassa asennossa edestä ja sivulta.

## Yksi pelaajarunko ja käsivarren nivelketju

Kaikki raidipaikat ja korttipajan 3D-esikatselu käyttävät Perusasua. Vanhan tallenteen `m` ja mieshahmo Kaarna käyttävät samaa miesrunkoa kuin `perusasu-m`. Aiemmin tallennettu kampaus sidotaan uuden pään kaulakoordinaatistoon. Hiusväri, varusteet ja kortin omistajuus kuuluvat alkuperäiseen tallenteeseen. Kasvovalikko näyttää kyseisessä käännöksessä saatavilla olevat päät.

Raapaisussa olkavarsi kiertyy hartian ympäri. Kyynärpää koukistuu yhdessä saranatasossa ja ranne seuraa kyynärvarren asentoa. Vasemman käden toinen isku peilaa saman liikeradan. Mittaa suhteelliset nivelkulmat jokaisessa animaation vaiheessa molemmille käsille sekä etu- ja sivukuvasta. Aja regressio komennolla `node --test server/player-weapon.test.mjs`.
