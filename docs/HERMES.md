# Pirstale – jatko Hermekselle 13.12.2026

Jatka kansiossa `C:\Users\kuron\Documents\ChatGPT\Pirstale\pirstale-casino-test`. Lue `AGENTS.md` ja `OHJE.md`. Työkopio on detached HEAD -tilassa GitHubin `omaquu/pirstale`-repon commitissa `c684ae1`. Ennen tätä muistiota paikallisia muutoksia oli 31 tiedostossa ja uusia tiedostoja 26. **Pelkkä GitHub-klooni ei sisällä niitä.** Luo haara nykyisestä tilasta ja tarkista myös seuraamattomat tiedostot komennolla `git status -uall`.

## Jatka tästä

1. **Raidin HUD ensin.** Käynnistä `npm run dev` ja avaa [testipöytä](http://127.0.0.1:5173/overlay/?preview=1&boss=iki-turso). Kytke Dev-paneelista päälle bossin HP-palkki, vuoropakka ja punainen bossikortti. Kaikki kolme ovat oletuksena pois päältä. Testaa 1, 5 ja 12 pelaajalla vuorojärjestys, taitojen korostus, korttien repeäminen ja OBS-rajaus. Aloita tiedostoista `src/overlay/RaidOverlayHud.tsx`, `src/overlay/bossCardData.ts` ja `src/main.tsx`. Seitsemällä 12 taistelubossista on vielä symboli muotokuvan paikalla.
2. **Tarkista kierros alusta palkintoihin.** Muumipappa ja WoW-pelaaja ovat paikallisesti mukana myös adminin bossikierrossa. Tarkista osumien ja tilavaikutusten ajoitus sekä voitto ja tappio. Arkun kannen pitää aueta ennen korttien ja kolikoiden lentoa. Iki-Turso V2 on kokeellinen vertailuversio.
3. **Tarkista kasino ja huutokauppa.** Kokeile kasinon sisääntulokameraa ja molempien juontajien videoiden sekä syvyyskarttojen synkkaa. Ota mukaan myös uudet PNG- ja WebM-tiedostot hakemistosta `public/cards/market/`.
4. **Julkaisu on kesken.** Tarkista muutokset ja tee commitit. Käyttöliittymä julkaistaan GitHub Pagesiin ja Node-rajapinta HP705:n `pirstale`-konttiin. SQLite-ohje on tiedostossa `docs/pirstale-palvelin.md`. Varmista lopuksi, että adminin valitsema bossi näkyy samana pelissä ja OBS:ssä.

Paikallisesti läpäisty 146/146 palvelintestiä, `tsc --noEmit`, `npm run build:worker` ja `npm run build:pages` polulla `/pirstale/`. Vite varoitti suurista JavaScript-paketeista. Selain- ja OBS-tarkistukset ovat tämän luovutuksen osalta avoinna.
