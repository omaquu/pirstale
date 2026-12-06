# Pirstaleen bossit ja korttiareenat

## Tuo alkuperäinen Gaussian-splat-areena

1. Avaa bossin hyväksytty HTML-esikatselu ja etsi sen käyttämä mallidata tai proseduraalinen generaattori. Tuo koko näkymä peliin. Kalman maasto, hautakivet ja kasvillisuus kuuluvat samaan kokonaisuuteen kuin Kalma. Iki-Turson kokonaisuuteen kuuluvat meri, kivet, roiskeet, majakka, valokeila sekä kuolema- ja aarrekohdat.
2. Säilytä splattien sijainnit, kolmen akselin mittakaavat, rotaatiot, värit, peittävyydet, normaalit ja luupainot. Säilytä efektiryhmien tunnisteet ja alkuperäisten animaatioiden ajoitus. Vertaa tulosta lähteeseen edestä, sivulta sekä kuoleman ja arkun ilmestymisen hetkellä.
3. Sovita lähde pelipöydän noin 7,45 × 9,35 yksikön alueelle. Käytä samaa muunnosta maastolle ja siihen sidotuille yksityiskohdille. Aseta 12 korttipaikkaa ja hahmot areenan pinnalle. Hae niiden järjestys ja keskitys tiedostosta `formation.ts`. Kohdista iskut hahmojen todellisiin pelikoordinaatteihin.
4. Tee animoitu, matalapolygoninen mesh varjoja varten. Mesh käyttää näkyvän Gaussian-bossin luumuunnoksia. Aseta verkolle `castShadow` ja ympäristön vastaanottajalle `receiveShadow`. Säilytä näkyvän pinnan alkuperäiset splatit.
5. Tarkista kehittäjäpaneelista kirkkaus, paletti, pikselikoko, dither, ulkoreunat ja sisäviivat. Testaa pöytä ja bossi myös pienellä dither-arvolla. Testaa päävaloa kahdesta suunnasta ja reunavaloa sivulta.
6. Rajaa OBS-kamera koko pöydän ja bossin ympärille myös saapumisen ja kuoleman aikana. Tarkista vaakakuva ja kapea selainikkuna. Tallenna kuoleman aikaleima taistelun tilaan, jotta saman arkun animaatio jatkuu oikein palkintovaiheessa ja uudelleen avatussa overlayssa.

## Ajoita hyökkäys, osuma ja bossin saapuminen

1. Valitse kohde hyökkäyksen alussa ja tallenna tunniste tapahtumaan. Suuntaa bossi kohteeseen ennakoinnin aikana. Sido lähde animoituun niveleen, kuten suuhun, ja laske loppupiste kohteen todellisesta paikasta.
2. Kirjaa hyökkäyksen käynnistys ja osuma pelin aikajanalle eri tapahtumina. Tarkista aluehyökkäyksen osumahetket kaikille 12 paikalle animaation kulkemalta reitiltä. Iki-Turson mitatut ajat ovat tiedostossa `src/cards/ikiTursoCombat.mjs`.
3. Kytke saapuminen tunnin kierroksen `PLAY_CARD`-vaiheen aloitusaikaan. Kameran ja efektien pitää siirtyä raidin kuvakulmaan itsestään. Uudelleen avattu overlay jatkaa oikeasta kohdasta.
4. Näytä arkku pelaajien voiton jälkeen. Säilytä voiton tila ja arkku levossa seuraavaan bossin saapumiseen tai pöydän nollaukseen asti.

## Tarkista ennen yhdistämistä

Avaa `/overlay/?preview=1` ja vaihda areenaa **Testipöydässä**. Iki-Turson suora osoite on `/overlay/?preview=1&boss=iki-turso` ja Kalman `/overlay/?preview=1&boss=kalma`. Testaa edestä ja molemmilta sivuilta. Iki-Tursolla aja myös 12 pelaajan testiraidi. Testiraidi käyttää samaa taistelumoottoria selaimen muistissa.

Katso, että efektin lähtökohta pysyy animoidussa nivelessä, osumateksti syntyy vasta kontaktissa, varjoverkko seuraa liikettä ja arkku pysyy bossin poissa ollessa. Esittele jokainen uusi efekti omalla painikkeellaan tekijän tarkastettavaksi. Kytke hyväksytty efekti livehyökkäykseen vasta, kun myös kohdistus ja ajoitus on tarkistettu.
