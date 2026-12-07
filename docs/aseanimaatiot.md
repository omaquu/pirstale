# Perusasun aseet ja kÃ¤sien liike

Raidin ja korttipajan Perusasu kÃ¤yttÃ¤vÃ¤t samaa asentoratkaisua. MÃ¤Ã¤rittele liikkeen avainasennot tiedostossa `src/overlay/playerBattlePose.js` mallin omassa koordinaatistossa. Hahmon etusuunta on +Z ja korkeusakseli +Y. Ratkaise ensin olkapÃ¤Ã¤, kyynÃ¤rpÃ¤Ã¤ ja ranne. Aseen kÃ¤densija saa tÃ¤mÃ¤n jÃ¤lkeen sijaintinsa skannatun kÃ¤mmenen pisteestÃ¤. KÃ¤sivarren pituus pysyy vakiona. KyynÃ¤rpÃ¤Ã¤n ohjaussuunta osoittaa ulospÃ¤in.

| Ase | Liike ja kiinnitys |
| --- | --- |
| Aseeton | EnsimmÃ¤inen isku kulkee oikealta eteen. Palvelimen toinen `attack`-tapahtuma, jossa `doubleAttack` on tosi, kÃ¤yttÃ¤Ã¤ vasenta kÃ¤ttÃ¤. |
| Kuunsirppi, tankin miekka | Oikea kÃ¤si nostaa terÃ¤n ja kiertÃ¤Ã¤ sen eteen viillossa. Kilpi seuraa vasenta kÃ¤ttÃ¤. KilpilyÃ¶nnin ja miekaniskun erottaa tapahtuman `shieldBash`. |
| AaltokeihÃ¤s | Oikea kÃ¤si vetÃ¤Ã¤ varren taakse ja tyÃ¶ntÃ¤Ã¤ kÃ¤rjen eteen. |
| Ketunjousi | Vasen kÃ¤si kannattelee jousta. Oikea vetÃ¤Ã¤ jÃ¤nteen posken sivulle. Nuolen perÃ¤ seuraa jÃ¤nteen keskikohtaa, ja nuolen kÃ¤rjen sijainti tallennetaan laukaisua varten. |
| Varjosauva ja Aamunkajo | KÃ¤si nostaa sauvan ja kÃ¤Ã¤ntÃ¤Ã¤ kÃ¤rjen kohteeseen. Ammus irtoaa kÃ¤rjestÃ¤. Aamunkajon kanavoitu valonsÃ¤de seuraa kÃ¤rjen sijaintia jokaisessa ruudussa. |

`playerWeaponParts.ts` lukee aseiden alkuperÃ¤iset splatit yhteisestÃ¤ `raid.splatbin`-aineistosta ja kiinnittÃ¤Ã¤ ne pelaajan luustoon. PÃ¤Ã¤kÃ¤den, sivukÃ¤den, jÃ¤nteen ja nuolen nivelet ovat 20â€“23. Uuden aseen kÃ¤densijan tulisi olla aseen paikallisen koordinaatiston origossa. MÃ¤Ã¤ritÃ¤ kÃ¤rjen tai nuolen kÃ¤rjen mitta samassa koordinaatistossa ennen hahmon skaalausta. NÃ¤in maailman mittakaava tai pÃ¶ytÃ¤paikka ei muuta otetta.

Korttipajan harjoitusvartija ja testiraidin bossi antavat osuman maailmanpaikan samalle ratkaisijalle. Aseen suunta lukittuu kohteeseen 580 millisekunnin laukaisuhetkellÃ¤. `sourceSlot` yhdistÃ¤Ã¤ ammuksen juuri sen lÃ¤hettÃ¤neeseen hahmoon. Tarkista erikseen raidiin uudelleen liittyminen ja usean pelaajan samanaikaiset ammukset.

Aja `node --test server/player-weapon.test.mjs`. Testi mittaa otteen virheen, kyynÃ¤rvarren liikeradan suhteessa keskivartalon suojatilaan, hyÃ¶kkÃ¤yskÃ¤den vaihtumisen ja tÃ¤htÃ¤yskulman. Visuaalisessa katselmuksessa tarkista myÃ¶s sormet, hihat ja hiukset edestÃ¤ ja sivulta koko hyÃ¶kkÃ¤yksen aikana. KÃ¤y lÃ¤pi molemmat Perusasut ja kaikki aseluokat.

## Lepo, osuma ja tanssi

Korttipajan liikepainikkeilla voi kokeilla lepoa, aseiskua, vastaanotettua osumaa ja tanssia. Sama luuranko toimii raidissa. Hahmon oma leporytmi liikuttaa lantiota, rintakehää, päätä ja käsivarsia. Osuma taivuttaa polvia ja paiskaa ylävartaloa hetkeksi taakse. Tanssissa vuorojalka nousee ja vastakkainen olkapää kiertyy eteen. Lantion, polven ja nilkan nivelet liikuttavat jalkaa kokonaisena. Hahmokohtainen leporytmi erottaa samassa raidissa seisovat pelaajat.

Yhden käden iskussa toinen käsi jatkaa lepoliikettä. Jousi tarvitsee molemmat kädet. Kohdistetun aseen suunta lasketaan vasta valmiista kämmenen paikasta. Ranteen ja kyynärvarren suhteellinen kierto saa tähtäyksessä olla enintään 10 astetta. Tarkista muutos myös pakatun Perusasu-mallin todellisista splattipisteistä. Automaattitesti mittaa pisteiden muodostaman kyynärvarren, ranteen ja kämmenen keskilinjan molemmilta puolilta.
