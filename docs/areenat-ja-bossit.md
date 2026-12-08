# Pirstaleen bossit ja korttiareenat

Jos sinulla on jo bossimalli ja hyökkäysdemo, aloita [raidibossin toteutusohjeesta](raidbossin-integrointi.md). Se näyttää, miten nykyiset kortit, pelaajahahmot ja taistelun aikajana kytketään malliin.

Katso [Gaussian-raidikartan ohjeesta](gaussian-raidikartan-opas.md), miten rakennat uuden pöytäpohjan, valot, kameran ja 12 pelaajapaikkaa. [Gaussian-kohtauksen resepti](splat-kohtauksen-resepti.md) auttaa mallintamaan pinnat ja pitämään splatit terävinä pelikoossa.

## Tuo alkuperäinen Gaussian-splat-areena

1. Avaa bossin hyväksytty HTML-esikatselu ja etsi sen käyttämä mallidata tai proseduraalinen generaattori. Tuo koko näkymä peliin. Kalman maasto, hautakivet ja kasvillisuus kuuluvat samaan kokonaisuuteen kuin Kalma. Iki-Turson kokonaisuuteen kuuluvat meri, kivet, roiskeet, majakka, veden heijastukset sekä kuolema- ja aarrekohdat.
2. Säilytä splattien sijainnit, kolmen akselin mittakaavat, rotaatiot, värit, peittävyydet, normaalit ja luupainot. Säilytä efektiryhmien tunnisteet ja alkuperäisten animaatioiden ajoitus. Vertaa tulosta lähteeseen edestä, sivulta sekä kuoleman ja arkun ilmestymisen hetkellä.
3. Sovita lähde pelipöydän noin 7,45 × 9,35 yksikön alueelle. Käytä samaa muunnosta maastolle ja siihen sidotuille yksityiskohdille. Aseta 12 korttipaikkaa ja hahmot areenan pinnalle. Hae niiden järjestys ja keskitys tiedostosta `formation.ts`. Kohdista iskut hahmojen todellisiin pelikoordinaatteihin.
4. Tee animoitu, matalapolygoninen mesh varjoja varten. Mesh käyttää näkyvän Gaussian-bossin luumuunnoksia. Aseta verkolle `castShadow` ja ympäristön vastaanottajalle `receiveShadow`. Säilytä näkyvän pinnan alkuperäiset splatit.
5. Tarkista kehittäjäpaneelista kirkkaus, paletti, pikselikoko, dither, ulkoreunat ja sisäviivat. Testaa pöytä ja bossi myös pienellä dither-arvolla. Testaa päävaloa kahdesta suunnasta ja reunavaloa sivulta.
6. Rajaa OBS-kamera koko pöydän ja bossin ympärille myös saapumisen ja kuoleman aikana. Tarkista vaakakuva ja kapea selainikkuna. Tallenna kuoleman aikaleima taistelun tilaan, jotta saman arkun animaatio jatkuu oikein palkintovaiheessa ja uudelleen avatussa overlayssa.

## Valitse splatin muoto pinnan mukaan

Tee muotovalinta malligeneraattorissa siinä vaiheessa, kun pinnan materiaali ja rakenne ovat tiedossa. `GaussianModel.shapes` sisältää yhden tavun kutakin splattia kohti samassa järjestyksessä kuin `skin`. Arvo 0 tarkoittaa pyöreää jalanjälkeä ja 1 kulmikasta. Vanha mallidata ilman muototaulukkoa piirtyy oletuksena pyöreänä. Kohdista pitkän splatin pääakseli pintaa tai karvan kasvusuuntaa pitkin.

| Yksityiskohta | Millä muodolla se pysyy luettavana |
| --- | --- |
| Iho, turkki, sileä luu ja liikkuvan veden pehmeä harja | Pyöreä tai suuntansa mukaan venytetty splatti säilyttää kaarevan siluetin. |
| Laudan katkaistu pää, hautakiven kaiverrus, sorkan lohkeama ja särmikäs kivipinta | Kulmikas splatti pitää katkon tai tasopinnan näkyvissä sivukulmasta. |
| Hiekka, pöly, usva ja vesipisarat | Pehmeä splatti sulautuu naapureihinsa. Sijoita sora ja lohkareet erillisiksi kulmikkaiksi yksityiskohdiksi. |

Yhdessä sarvessa voi käyttää pyöreää muotoa kaarevaan runkoon ja kulmikasta muotoa kuluneeseen kärkeen. Varmista, että mahdollinen harvennus, rajaus ja lajittelu säilyttävät muototiedon yhteyden oikeaan splattiin. Anna saman piirtoerän käsitellä kumpikin muoto.

Testaa dev-paneelin automaattinen, pyöreäksi pakotettu ja neliöksi pakotettu tila pysäytetyllä kameralla. Automaattitilassa valitun puupinnan ja pehmeän pinnan tulee erottua samassa kuvassa. Vertaa myös hahmon sivusiluettia sekä 12 kortin luettavuutta raidin tavallisessa kuvakulmassa.

## Ajoita hyökkäys, osuma ja bossin saapuminen

1. Valitse kohde hyökkäyksen alussa ja tallenna tunniste tapahtumaan. Suuntaa bossi kohteeseen ennakoinnin aikana. Sido lähde animoituun niveleen, kuten suuhun, ja laske loppupiste kohteen todellisesta paikasta.
2. Kirjaa hyökkäyksen käynnistys ja osuma pelin aikajanalle eri tapahtumina. Tarkista aluehyökkäyksen osumahetket kaikille 12 paikalle animaation kulkemalta reitiltä. Iki-Turson mitatut ajat ovat tiedostossa `src/cards/ikiTursoCombat.mjs`.
3. Kytke saapuminen tunnin kierroksen `PLAY_CARD`-vaiheen aloitusaikaan. Kameran ja efektien pitää siirtyä raidin kuvakulmaan itsestään. Uudelleen avattu overlay jatkaa oikeasta kohdasta.
4. Näytä arkku pelaajien voiton jälkeen. Säilytä voiton tila ja arkku levossa seuraavaan bossin saapumiseen tai pöydän nollaukseen asti.

## Tarkista ennen yhdistämistä

Avaa `/overlay/?preview=1` ja vaihda areenaa **Testipöydässä**. Avaa suoraan [Iki-Turso](https://omaquu.github.io/pirstale/overlay/?preview=1&boss=iki-turso), [Varjolukki](https://omaquu.github.io/pirstale/overlay/?preview=1&boss=spider) tai [Kalman testipöytä](https://omaquu.github.io/pirstale/overlay/?preview=1&boss=kalma). Uuden bossin julkaistua kiertoa ohjaa [`officialRaidBosses`](../src/cards/raidBosses.mjs). Lisää bossi kiertoon vasta hyväksytyn esikatselun jälkeen. Testaa edestä ja molemmilta sivuilta. Iki-Tursolla aja myös 12 pelaajan testiraidi. Testiraidi käyttää samaa taistelumoottoria selaimen muistissa.

Katso, että efektin lähtökohta pysyy animoidussa nivelessä, osumateksti syntyy vasta kontaktissa, varjoverkko seuraa liikettä ja arkku pysyy bossin poissa ollessa. Esittele jokainen uusi efekti omalla painikkeellaan tekijän tarkastettavaksi. Kytke hyväksytty efekti livehyökkäykseen vasta, kun myös kohdistus ja ajoitus on tarkistettu.

## Kalman korttipöytä

Kalman maasto käyttää alkuperäistä hautausmaageneraattoria. Kivitasot, hautakivien suorakaiteet ja kruunun metallireuna käyttävät nelikulmaisia splatteja. Kallo, luut, usva ja pyöreät kaaret käyttävät pyöreitä splatteja. Tarkista jokainen korttisyvennys lopullisen areenasovituksen jälkeen myös splatin 2,75 sigman säteellä. Maan ja kiveyksen paksuus kuuluu pinnan normaalin suuntaiselle paikalliselle akselille.

Pääkalloloitsu lähettää yhden vihreän kallon enintään neljälle eri elossa olevalle pelaajalle. Kalma jakaa ne pöydän kaarelle. Seuraava taito aiheuttaa yhden osuman kullekin merkitylle pelaajalle. Kuolleen kohteen tilalle valitaan seuraava vielä merkitsemätön elossa oleva pelaaja. Tapahtumaloki sisältää kaikki aktiiviset kohdetunnukset, joten toisto ja uudelleenliittyminen käyttävät samoja kohteita. Kalman kilpi pysyy, kunnes sen HP on kulunut loppuun.

Kalman alla ja kaikissa kahdessatoista korttipaikassa näkyy sama hautausmaan maa. Säilytä alkuperäiset maa- ja sorasplatit. Madalla mahdolliset kohoumat korttipinnan alle ja poista ainoastaan pelikortin tilaan ulottuvat rekvisiitat. Käytä hautausmaan harmaanvihreää täytevaloa.

Luupyörremyrskyssä pyörivät luut ja pöly. Kalma pysyy paikallaan ja ohjaa myrskyä käsillään. Tarkista vuorotteleva olkavarsien liike myös odotuksessa. Kalloheiton lähtöpiste seuraa saman animaation vasenta kämmentä.

Luurangon raapaisu osuu 1 290 ms kutsun alusta. Raidin vahinko ja kolme viiltoa käyttävät samaa `KALMA_CLAW_CONTACT_MS`-arvoa. Piirrä viillot kohteen kameranpuoleiselle pinnalle syvyyspuskurin kanssa, jotta ne näkyvät pelaajan ja maaston edessä. Testaa kokonaisella pöydällä sekä raapaisun osumakuva että luiden hajoaminen.

Kuoleman hetkellä mallin omat kylkiluut, nikamat, raajaluut ja kruunattu kallo irtoavat: 222 kappaletta lentää kaarilla, kimpoaa kerran ja häviää ennen arkun ilmestymistä. Avaamalla saman voiton myöhemmin näkee kierroksen alkuperäisen arkun.


## Gaussian-pinnan ja efektien piirto

Kuvaa splatin keskipiste, kolme akselimittaa ja suunta mallin paikallisissa koordinaateissa. Valinnainen `GaussianModel.shapes` sisältää yhden tavun splattia kohti. Arvo 0 antaa pyöristetyn Gaussian-jalanjäljen ja 1 kulmikkaan, pehmeäreunaisen jalanjäljen. Käytä kulmikasta esimerkiksi hakatun kiven, puun ja metallin rakenteisiin. Säilytä muototieto materiaalin rajauksessa ja mallin osien yhdistämisessä. Dev-paneelin Auto käyttää mallin tietoa. Pakotettu pyöreä tai neliö toimii vertailuna.

Piirrä Gaussian-pelaajat yhteen `ArenaArtLayer`-ryhmään (`kind="actors"`). Sama polku palvelee yhden hahmon korttipajaa ja kahtatoista raidihahmoa. Bossi saa oman värin ja syvyyden. Kokoa samanaikaiset kutsutut luurangot ja pääkallot samaan efektiryhmään. Sijoita DOM-tekstit ryhmän ulkopuolelle. Kun ase rekisteröi suukappaleen tai käden sijainnin, `useArtHostScene()` palauttaa alkuperäisen pelinäkymän myös sisäisestä piirrosta.

2×2 Supersample ottaa neljä peittonäytettä taidepikseliä kohti. Hard Pixel lukitsee värin pikseliruudukkoon. Reunoilla käytetään lähintä peitettyä syvyyttä, jotta taustalla liikkuva valo ei vuoda hahmon läpi. Sisäviivat käyttävät pinnan taitosta ja paikallista värirajaa. Pöydän oma sisäviivasäädin vaikuttaa areenaan. Hahmojen säädin ohjaa pelaajia, bossia ja kutsuttuja olentoja. Testaa kummatkin kuvasta, jossa kamera, animaatio ja sade on pysäytetty. Vertaa samalla taidepikselikoolla supersamplausta sekä pehmeillä että kovilla pikseleillä.

### Ditherin säätö ja tarkistus

Pöydän dither säätää merta tai hautausmaan maastoa. Hahmojen dither säätää bossia, pelaajia ja Kalman kutsuja. Kumpikin liukusäädin etenee prosenttiyksiköittäin. Nolla näyttää alkuperäisen pigmentin valitulla paletilla. 2 % on hienovarainen, 34 % erottuu tekstuurissa ja 100 % tuo 4 × 4 -Bayer-kuvion selvästi esiin. Hahmojen lähtöarvo on 6 % ja pöydän 34 %.

Tee vertailu samalla kameralla ja pysäytetyllä animaatiolla. Ota ensin kuva nollassa ja nosta vain testattavan kerroksen arvoa. Kokeile ilman palettia ja uudelleen Dark Fantasy 24 -paletilla. Ilman palettia kuvio muuttaa pikselin kirkkautta. Kiinteällä paletilla se vaihtaa osan pikseleistä paletin viereiseen sävyyn. Vertaa myös peittokanavaa. Sen pitää olla sama kaikilla voimakkuuksilla, jotta valot eivät pääse näkyviin hahmon läpi ditheriä nostettaessa.
