# Gaussian-raidikartan rakentaminen

Pelin virallinen raidikartta on [Iki-Turson live-meripöytä](https://omaquu.github.io/pirstale/overlay/Iki-Turso-Meripoyta.html). [Alkuperäinen HTML-vertailu](https://omaquu.github.io/pirstale/overlay/references/Iki-Turso-Meripoyta.html) sisältää leikatun soikean basaltinreunan, aaltoilevan meren, kaksi valopoijua ja 12 pelaajalauttaa korttipaikkoineen. Majakka ja bossi muodostavat yhdessä areenan takaosan siluetin.

## 1. Lukitse pelitaso ja sommittelu

1. Piirrä ylhäältä areenan pohja, 12 korttipaikkaa ja niitä vastaavat pelaajan paikat. Sovita rekvisiitta niiden ympärille. Peli jakaa osallistujat paikoille `formation.ts`-tiedoston säännöillä.
2. Sijoita bossin ankkuri, sen rakennus ja osumakohteet samaan koordinaatistoon. Myrskymeren ovaalin säteet ovat 6,9 ja 8,6 ja keskipiste on Z-akselilla 2,1. Pelin kortit seuraavat HTML-viennin animoituja korttipaikkoja.
3. Tarkista etuviisto, sivu ja takaviisto ennen yksityiskohtia. Pidä kortit, nimet ja HP-palkit näkyvissä myös ääriasentojen aikana. Kuvaa lepoasento, kokonainen hyökkäys ja lootin ilmestyminen.

## 2. Rakenna pinnat ja materiaalit

1. Näytteistä kivi ja puu tiheiksi, kulmikkaiksi pinnoiksi. Käytä vedenharjoissa, vaahdossa ja sateessa pehmeää pyöreää jalanjälkeä. Pidä katon ja leikatun pohjan syvyys näkyvänä sivulta.
2. Käytä siemenellistä satunnaisuutta, jotta toistettava koonti tuottaa samat pinnat. Tallenna splatin koko, pigmentti, normaali ja läpinäkyvyys.
3. Lukitse vesi, vaahto ja sade samaan aaltokorkeuteen. Kelluta lautta, hahmo, kortti ja sen tilarivit omissa ankkureissaan. Pidä poijun valo ja heijastus samassa paikassa.
4. Tee valaisimille erilliset voimakkuudet. Tarkista päävalo, ympäristövalo, reunavalo, värikylläisyys ja valaisevien pintojen sammutus. Käsittele alkuperäinen paletti, pikseliruudukko ja dither yhdessä loppupassissa. Säilytä läpinäkyvä tausta OBS:ssa.
5. Laske majakan pyörivän keilan ensimmäinen osuma bossin animoituun varjogeometriaan. Käytä samaa katkaisuetäisyyttä ilmakeilassa ja veden suuntaheijastuksessa. Piirrä ilmakeila syvyyspuskurin ja paikallisessa HTML:ssä päivittyvän syvyysjärjestyksen mukaan.
6. Lisää vedenpintaan ja läheiseen maastoon heikko, lämminsävyinen hajavalo, joka himmenee etäisyyden mukaan. Sido se majakan voimakkuuteen ja sammumisanimaatioon. Hajavalo näkyy myös silloin, kun bossi peittää keilan.

## 3. Sido liike taistelun kelloon

1. Käytä samaa luustoa ja poseerausta bossille, varjoille ja efektilähteille. Laske vesisuihkun lähtö suun luusta ja päätepiste valitun pelaajan ankkurista.
2. Varaa pää- ja leukaluulle oma liike. Kun kohde vaihtuu lauttakaaren toiselle puolelle, lähennä suuntaa lyhintä kaarta, pidä pään rullaus hallittuna ja rajaa nyökkäys. Testaa erityisesti paikat 6–12 ja kummatkin reunapaikat.
3. Sido sukelluksen vesiroiske samaan hetkeen, jolloin pää ylittää vedenpinnan. Liikuta aallonharjaa ja kelluvia kohteita samalla tapahtumalla. Tarkista, että osumateksti ja vahinko kirjautuvat samaan aikaan kaikilla 12 paikalla.

## 4. Lisää cinematic-kamera

1. Määritä ensin tavallinen pelikamera. Meripöytä käyttää alkuperäisen HTML:n kameraa ja sen liikerataa. Aseta elokuvalliselle liikkeelle avainkuvat ennen iskun ennakointia, kontaktissa ja palautuessa. Kirjaa jokaiselle kuvalle kulma, etäisyys ja kohdepiste.
2. Pehmennä liikkeen alku ja loppu. Rajoita zoomausta koko pöydän, bossin ja rakennusten rajauksella. Pidä vesisuihkun lähtö ja kohde samassa kuvassa.
3. Tee liikkeestä valinnainen Dev-säädöissä. Pienennä tai jätä pois elokuvallinen kameraliike vähennetyn liikkeen tilassa. Testaa myös leveä OBS-kuva ja kapea selainikkuna.
4. Aloita Iki-Turson kaatumiskuva nykyisestä kamerapositiosta. Siirrä kohdistus majakasta arkkuun samalla taistelukellolla, jolla arkku nousee. Palauta kamera rauhallisesti ennen palkintojen jakoa.

## 5. Tarkista peliin siirto

- Kopioi hyväksytty HTML sellaisenaan tiedostoon `public/overlay/references/Iki-Turso-Meripoyta.html`. `scripts/myrskymeri-html.mjs` tarkistaa viennin SHA-256-tiivisteen ja lisää tuotannossa kytkennät taistelukelloon, animaatioihin ja pelaajalauttoihin. Meripöytäreitti lataa yhteisen raidin, joka upottaa tämän version alkuperäisestä renderöijästä.
- Piirrä pelikortit areenan värikäsittelyn jälkeen. Heijasta lauttojen alkuperäiset korttipaikat pelikameran läpi ja säädä korttien pikselikoko ja dither omilla liukusäätimillään.
- Aseta pöydän ja hahmojen mukautuvien ruudukkojen peruskoot erikseen Dev-säädöissä. Myrskymeren arkku kuuluu ympäristön ruudukkoon. Tallenna profiili areenalle ja tarkista se selaimen uudelleenlatauksella.
- Avaa ensin itsenäinen vertailu ja pelin Iki-Turso-esikatselu samalla kuvakulmalla. Vertaa veden pintaa, basaltin reunan muotoa, majakan valoa ja hahmojen siluetteja.
- Dev-demopöydässä voi vaihtaa Iki-Turson meripöydän ja Varjolukin seittiluolan välillä. Viralliset raidit vuorottelevat adminissa tallennetun bossikierron mukaan.
- Aja koko 12 pelaajan testiraidi. Tarkista molemmat reunapaikat, majakan kuolemaan liittyvä hajoaminen ja arkun ilmestyminen.
- Säilytä kierroksen sää kuolemassa ja palkintovaiheessa. Tarkista testipöydässä, että Myrskymeren kannen sarana avaa arkun ennen ensimmäistä luuttia.
- Testaa säätimet pysäytetyllä kuvalla ja cinematic-kamera liikkeessä. Tarkista OBS-taustan läpinäkyvyys. Mittaa ruutuaika samalla laitteella ja samalla resoluutiolla.

Lisätietoa toteutuksesta löytyy [splattien reseptistä](splat-kohtauksen-resepti.md), [areenaohjeesta](areenat-ja-bossit.md) ja [Iki-Turson liikeohjeesta](iki-turso-motion.md).
