# Terävän Gaussian-pikselikohtauksen resepti

[Gaussian-raidikartan rakentaminen](gaussian-raidikartan-opas.md) kokoaa meripöydän sommittelun, materiaalit, taistelukellon ja cinematic-kameran yhdeksi työjärjestykseksi.

Lue ja ymmärrä tämä resepti ennen kuin aloitat uuden dioraaman, raidiareenaehdotuksen tai bossin mallin. Käy läpi lopun lähteet ja käyttäjän hyväksymät ratkaisut. Kirjaa lähtökuvat, pelitaso, tärkeimmät kuvakulmat ja käytettävä pikselikoko ennen mallintamista. Tarkkuuden vertailukohta on Iki-Turson meripöytä pelin kamerassa.

## 1. Mallinna luettava pienoismaailma

- Valitse yksi selkeä pääaihe ja kuvaa se etuviistosta, sivulta ja takaa. Rakenna pinnat maailmakoordinaatteihin. Käytä kiville, ajoneuvon pellille ja holveille sulkeutuvia pintoja sekä kasvillisuudelle haaroja ja rajattuja lehtiryhmiä.
- Aseta pelikentän korkeus ennen sommittelua. Raidilla käytä suoraan `formation.ts`-tiedoston 12 kortti- ja pelaaja-ankkuria. Jätä korkeat seinät taakse. Tarkista peittyvätkö kortit, nimet, HP tai hyökkäyksen osumakohta.
- Käytä siemenellisiä materiaalivaihteluita. Piirrä saumat muotoina ja sävyeroina. Jaa kivi selvästi erottuviin kappaleisiin. Lisää ohut ikkunasäleikkö tai auton listat vasta, kun mallin suuret muodot toimivat.

## 2. Näytteistä pinnat ja niiden reunat

| Pinta | Toimiva lähtöarvo tässä mittakaavassa |
| --- | --- |
| Laaja lattia ja seinä | Näyteväli 0,041–0,050 maailmanyksikköä. Säde noin 0,74–0,79 kertaa näyteväli. |
| Holvin lista ja säleikkö | Näyteväli 0,013–0,032. Kohdista splat pinnan normaalilla. |
| Havut, lehdet, seitti | Kevyt pyöreä jalanjälki. Ohuet varret ja seitti voidaan näytteistää käyrää pitkin. |
| Kivi, pelti ja laatoitus | Kulmikas jalanjälki. Normaalin suuntainen akseli noin 0,10–0,16 kertaa säde. |

Näytteistä myös leikatun pohjan syvyys 0,33 yksikön matkalta. Tiivistä reunan näytteet todellisen kaaripituuden mukaan. Varmista, että veden, maan ja leikkauspinnan rajat kohtaavat. Testaa reikä sivulta ennen kuin kasvatat Gaussianin sädettä.

## 3. Piirrä, valaise ja rajaa sävyt

1. Käytä `GaussianActor solidSurface`-tilaa kiinteälle pinnalle. Näytteen ydin kirjoittaa syvyyden ja jalanjäljen ulkopuoli leikataan. Pehmeää läpinäkyvää Gaussia käytetään esimerkiksi pölyssä, hehkussa ja muissa erillisissä efekteissä. Järjestä läpinäkyvät splatit syvyyssuunnassa. Kiinteän pinnan syvyyspuskuri ratkaisee näkyvyysjärjestyksen.
2. Sijoita kaksi eriväristä paikallisvaloa. Suuntaa lämmin valo näkyvään aiheeseen ja kylmä valo täyttämään varjopuolta. Laske valon putoaminen ja pinnan normaalin vaikutus jokaiselle splatille. Kuukappelissa lähtökohdat näkee `DioramaGallery.tsx`-tiedoston sinisessä ikkunavalossa ja lämpimässä alttarivalossa.
3. Käytä materiaalikohtaisia sävyramppeja ja lopuksi kevyttä sävyjen porrastusta. Testissä dioraamapuskurin enimmäiskoko on 768 × 540 ja suurennus käyttää lähimmän naapurin näytteenottoa. Pidä dither yhdessä loppupassissa. Kirkkaiden pinnoitteiden alla pitää silti näkyä sauma, ehyen splat-reunan siluetti ja selvä syvyys.

## 4. Peitto, varjot ja pelitaso

- Rakenna kattoon ja muihin umpinaisiin kohteisiin oikea peittävä pinta. Tarkista lähikuvassa, pääseekö kirkas ikkuna tai valo vuotamaan sen läpi sivulta, ylhäältä tai risteävällä animaatiolla. Majakan kuparikaton peittävä ydin, tiivis kulmikas näytteistys ja räystään alapinta ovat esimerkit tiedostossa `src/overlay/ikiTurso/model.js`.
- Lisää hahmolle ja bossille kevyet varjoverkot. Anna niiden seurata samojen nivelten liikkeitä kuin näkyvä malli ja lisää areenaan varjon vastaanottava pintaverkko. Testaa, että päävalon suunnan vaihto siirtää varjoa maan päällä ja että piilotettu bossi lakkaa varjostamasta.
- Sijoita maassa oleva HP-taulu lähelle pintakerrosta ja pidä se maan suuntaisena. Nosta vedessä olevaa taulua aallonharjan verran, myös sukelluksen roiskeaallon osuessa. Kelluta korttia ja sen tilarivejä yhtenä kokonaisuutena. Käytä yhteistä korttiasettelua, jossa debuffit ovat kortin yläpuolella ja HP ja buffit alapuolella. Tarkista 12 kortin tilarivien näkyvyys, korttien reunat ja pelaajalautat.
- Kun tavoitteena on `Pelaajahahmo.html`-mallin dither, käytä yhtä keskitettyä 4 × 4 Bayer-matriisia valmiissa pikseliruudukossa. Pelaajamallin versio käyttää lineaarista liukusäädintä ja amplitudia 0,037 näyttöväriavaruudessa. Aja palettimuunnos ditherin jälkeen. Vertaa asetusta 0–100 % samalla pysäytetyllä kuvalla sekä 2×-ylinäytteistyksellä.

## 5. Toistettava tarkistus

1. Aja `npm run build` ja avaa `/overlay/?preview=1&scene=lahderauniot`. Tarkista myös `kuukappeli` ja `neonkuja`. Käytä samoja kamera- ja näytön asetuksia ennen/jälkeen-kuvissa.
2. Katso Holvikiven sauma, Kuukappelin ikkunaristikko ja Neonkujan tuulilasin reunat normaalietäisyydeltä. Kierrä kohdetta, jotta siluetti säilyy. Tarkista samat kohdat suurennetussa kuvassa ja n. 390 pikselin levyisessä ikkunassa. Ohut reunasauma ja oikein peittyvä tausta ovat tärkeämpiä kuin splattien määrä.
3. Katso areenan kaikki 12 paikkaa, paina jokainen bossin isku ja tarkista seitti-, myrkky- ja HP-tilat. Seittiluolan testiosoite on `/overlay/?preview=1&boss=spider`. Varmista myös normaali tuntirotaatio ja lootin jälkeinen arkku.

## Käyttäjän hyväksymät ratkaisut

| Hyväksytty ratkaisu | Sovella jatkossa | Vertailu |
| --- | --- | --- |
| Iki-Turso-Meripoyta, 7.12.2026 | Käytä soikean meripöydän leikattua basaltinreunaa, valopoijuja ja 12 kelluvaa pelaajapaikkaa merikohtausten vertailukohtana. | `Iki-Turso-Meripoyta.html` ja `/overlay/?preview=1&boss=iki-turso` |
| Varjolukin seittiluolan rakentamistapa, 7.12.2026 | Kokoa luola terävistä, epäsäännöllisistä kivipinnoista. Tee seiteistä ohuet, kaarevat 3D-pinnat. Pidä korkeat kivipilarit ja seitit bossin takana ja pelikorttien alue avoimena. | `/overlay/?preview=1&boss=spider` |

Lisää rivi, kun käyttäjä nimeää toimivan ratkaisun tai hyväksyy esikatselun. Kirjaa, mikä rakenne, pintatapa tai asetus hyväksyttiin ja millä näkymällä sen voi varmistaa.

## Lähteet

Taustalla [Loktarin julkaisu](https://x.com/loktar00/status/2122087496712413282), [julkaisun peilattu teksti](https://teapawt.org/radiancefields) ja [Cobanovin kohtausopas](https://github.com/cobanov/pixelart-gaussiansplat/blob/main/docs/make-a-scene.md). Loktar kuvaa koodissa rakennettuja suunnattuja ellipsoideja, pientä pikselipuskuria, palettia ja lämmin–kylmä-valaisua. Yllä olevat mitat perustuvat Pirstalen kohtauksiin.
