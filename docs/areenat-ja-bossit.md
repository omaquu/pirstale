# Pirstaleen bossit ja korttiareenat

## Rakenna areena pelipöydän koordinaatteihin

1. Tee ympäristö hakemistoon `src/overlay/<bossi>/`. Liitä se `RaidScene`-komponenttiin. Pöydän yhteinen koko on noin 7,45 × 9,35 peliyksikköä. Säilytä kaikki 12 korttipaikkaa ja niiden kaari.
2. Ota korttien ja hahmojen paikat `formation.ts`-tiedostosta. Jos areenan alusta muuttaa hahmojen korkeutta, käytä samaa areenakohtaista muunnosta hahmoille, kohdistukselle, osumille ja vahinkoteksteille. Vajaat raidit keskitetään `slotIndexFor`-funktiolla.
3. Lisää varjoja vastaanottava mesh ympäristön pinnan yläpuolelle. Valitse pohjan, lautojen, tukien ja muiden kiinteiden kappaleiden toteutus niin, että ne kestävät katselun myös sivuilta.

## Yhdistä Gaussiset splatit, mesh ja shaderit

| Osa | Toteutus |
| --- | --- |
| Bossin pinta | Vie splattien sijainti, skaala, väri, peittävyys, normaali ja luupaino. Käytä `GaussianActor`-renderöintiä, joka projisoi jokaisen splatin kameran mukaan. |
| Varjot | Tee matalapolygoninen varjoverkko. Käytä samoja nivelmuunnoksia kuin näkyvässä bossissa. Aseta verkolle `castShadow` ja vastaanottajalle `receiveShadow`. |
| Valaistus | Anna splattien shaderille päävalon suunta ja korkeus sekä pää-, ympäristö- ja reunavalon voimakkuus. Tarkista jokainen säädin ääripäissä. |
| Efektit | Tee suihkut, pöly, usva ja vaahto kolmiulotteisilla shader-partikkeleilla. Käytä Gaussisia splatteja, kun haluat yksityiskohtaisen, eri kuvakulmissa toimivan tilavuuden. |

Iki-Turson esimerkki on hakemistossa `src/overlay/ikiTurso/`. Sen 34 % dither on oma näkymänsä asetus. Kalman esimerkki on hakemistossa `src/overlay/kalma/`, jossa hautausmaa, bossi ja kokeiltavat efektit ovat omissa komponenteissaan.

## Ajoita hyökkäys, osuma ja bossin saapuminen

1. Valitse kohde hyökkäyksen alussa ja tallenna tunniste tapahtumaan. Suuntaa bossi kohteeseen ennakoinnin aikana. Sido lähde animoituun niveleen, kuten suuhun, ja laske loppupiste kohteen todellisesta paikasta.
2. Kirjaa hyökkäyksen käynnistys ja osuma pelin aikajanalle eri tapahtumina. Tarkista aluehyökkäyksen osumahetket kaikille 12 paikalle animaation kulkemalta reitiltä. Iki-Turson mitatut ajat ovat tiedostossa `src/cards/ikiTursoCombat.mjs`.
3. Kytke saapuminen tunnin kierroksen `PLAY_CARD`-vaiheen aloitusaikaan. Kameran ja efektien pitää siirtyä raidin kuvakulmaan itsestään. Uudelleen avattu overlay jatkaa oikeasta kohdasta.
4. Näytä arkku puolueen voiton jälkeen. Säilytä voiton tila ja arkku levossa seuraavaan bossin saapumiseen tai pöydän nollaukseen asti.

## Tarkista ennen yhdistämistä

Avaa `/overlay/?preview=1` ja vaihda areenaa **Testipöydässä**. Iki-Turson suora osoite on `/overlay/?preview=1&boss=iki-turso` ja Kalman `/overlay/?preview=1&boss=kalma`. Testaa edestä ja molemmilta sivuilta. Iki-Tursolla aja myös 12 pelaajan testiraidi. Testiraidi käyttää samaa taistelumoottoria selaimen muistissa.

Katso, että efektin lähtökohta pysyy animoidussa nivelessä, osumateksti syntyy vasta kontaktissa, varjoverkko seuraa liikettä ja arkku pysyy bossin poissa ollessa. Esittele jokainen uusi efekti omalla painikkeellaan tekijän tarkastettavaksi. Kytke hyväksytty efekti livehyökkäykseen vasta, kun myös kohdistus ja ajoitus on tarkistettu.
