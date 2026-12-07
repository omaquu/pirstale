# Perusasun aseet ja käsien liike

Raidin ja korttipajan Perusasu käyttävät samaa asentoratkaisua. Määrittele liikkeen avainasennot tiedostossa `src/overlay/playerBattlePose.js` mallin omassa koordinaatistossa. Hahmon etusuunta on +Z ja korkeusakseli +Y. Ratkaise ensin olkapää, kyynärpää ja ranne. Aseen kädensija saa tämän jälkeen sijaintinsa skannatun kämmenen pisteestä. Käsivarren pituus pysyy vakiona. Kyynärpään ohjaussuunta osoittaa ulospäin.

| Ase | Liike ja kiinnitys |
| --- | --- |
| Aseeton | Ensimmäinen isku kulkee oikealta eteen. Palvelimen toinen `attack`-tapahtuma, jossa `doubleAttack` on tosi, käyttää vasenta kättä. |
| Kuunsirppi, tankin miekka | Oikea käsi nostaa terän ja kiertää sen eteen viillossa. Kilpi seuraa vasenta kättä. Kilpilyönnin ja miekaniskun erottaa tapahtuman `shieldBash`. |
| Aaltokeihäs | Oikea käsi vetää varren taakse ja työntää kärjen eteen. |
| Ketunjousi | Vasen käsi kannattelee jousta. Oikea vetää jänteen posken sivulle. Nuolen perä seuraa jänteen keskikohtaa, ja nuolen kärjen sijainti tallennetaan laukaisua varten. |
| Varjosauva ja Aamunkajo | Käsi nostaa sauvan ja kääntää kärjen kohteeseen. Ammus irtoaa kärjestä. Aamunkajon kanavoitu valonsäde seuraa kärjen sijaintia jokaisessa ruudussa. |

`playerWeaponParts.ts` lukee aseiden alkuperäiset splatit yhteisestä `raid.splatbin`-aineistosta ja kiinnittää ne pelaajan luustoon. Pääkäden, sivukäden, jänteen ja nuolen nivelet ovat 20–23. Uuden aseen kädensijan tulisi olla aseen paikallisen koordinaatiston origossa. Määritä kärjen tai nuolen kärjen mitta samassa koordinaatistossa ennen hahmon skaalausta. Näin maailman mittakaava tai pöytäpaikka ei muuta otetta.

Korttipajan harjoitusvartija ja testiraidin bossi antavat osuman maailmanpaikan samalle ratkaisijalle. Aseen suunta lukittuu kohteeseen 580 millisekunnin laukaisuhetkellä. `sourceSlot` yhdistää ammuksen juuri sen lähettäneeseen hahmoon. Tarkista erikseen raidiin uudelleen liittyminen ja usean pelaajan samanaikaiset ammukset.

Aja `node --test server/player-weapon.test.mjs`. Testi mittaa otteen virheen, kyynärvarren liikeradan suhteessa keskivartalon suojatilaan, hyökkäyskäden vaihtumisen ja tähtäyskulman. Visuaalisessa katselmuksessa tarkista myös sormet, hihat ja hiukset edestä ja sivulta koko hyökkäyksen aikana. Käy läpi molemmat Perusasut ja kaikki aseluokat.
