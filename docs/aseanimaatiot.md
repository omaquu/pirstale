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

## Lepo, osuma ja tanssi

Korttipajan ensimmäinen asento on lepo. Hahmon rintakehä nousee hengityksessä noin kaksi millimetriä ja kallistuu alle puoli astetta. Jalkapohjat ja lantio pysyvät paikallaan. Isku-painike laukaisee yhden hyökkäyksen. Hahmon osuma taivuttaa polvia ja taittaa ylävartaloa hetkeksi taakse. Tanssissa vuorojalka nousee ja vastakkainen olkapää kiertyy eteen.

Aseiskun kohdepiste on mallin kämmenessä. Ratkaise olkapään, kyynärpään ja kämmenen muodostama ketju niin, että ranne jatkaa kyynärvarren suuntaa. Yhden käden aseessa vapaa käsi saa vain hengityksen liikkeen. Jousi tarvitsee molemmat kädet. Kun pelaaja pukee aseen, kädensijaan tarttuvat sormet kaartuvat alkuperäisestä skannauksesta rystysistä lähtien. Splattien sijainnit ja kierto muuttuvat yhdessä. Suuntaa ammus valmiista otteesta.

Tarkista lähikuvassa myös ennen osumaa tapahtuva valmistelu. Sauvan ja miekan kahvan pitää kulkea suljettujen sormien läpi. Tarkista tyhjän käden korkeus, ranteen jatkuvuus ja hihan reuna myös sivulta. Automaattitesti tarkistaa alkuperäisen Perusasu-mallin sormenpäät sekä kyynärvarren, ranteen ja kämmenen keskilinjan.
