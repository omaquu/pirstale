# Legendary- ja Unique-korttien erikoisedut

| Kortti | Etu | Käyttäjän haitta |
|---|---|---|
| Legendary-hahmo | +8 aloituskilpeä raidissa | — |
| Unique-hahmo | +12 hyökkäystä | −15 % maksimi-HP |
| Haarniska | +10 aloituskilpeä raidissa | — |
| Aamunkudoksen haarniska | +2 suojaa koko raidiseurueelle | — |
| Aamunkajon aurinkolasit | +10 prosenttiyksikköä kriittisiin osumiin | — |
| Aamunkajon sädekruunu | +3 nopeutta | — |
| Aamunkajon leijonanhäntä | +12 prosenttiyksikköä saalisonneen | — |
| Aamunkajon sulkasiivet | +12 prosenttiyksikköä tuplaiskun mahdollisuuteen | — |
| Enkelinsiivet | +8 prosenttiyksikköä väistöön | — |
| Aamunkajo | +5 parannusta | — |
| Aurinkovalli | +12 aloituskilpeä raidissa | — |
| Yöbrokadi | +10 % raidin yhteistä kultaa ja 10 %:n mahdollisuus lisäkappaleeseen jokaisesta pakkanostosta | −20 % maksimi-HP |
| Salamavisiiri | +28 prosenttiyksikköä kriittisiin osumiin | −10 prosenttiyksikköä väistöön |
| Pimennyksen tähtivisiiri | +28 prosenttiyksikköä harvinaisuuslöytöön | −3 nopeutta |
| Pimennyksen kuuhuppu | +26 aloituskilpeä raidissa | −5 prosenttiyksikköä kriittisiin osumiin |
| Pimennyksen pyrstötähti | +32 prosenttiyksikköä saalisonneen | −7 prosenttiyksikköä väistöön |
| Pimennyksen sirppisiivet | +18 prosenttiyksikköä väistöön | −25 % maksimi-HP |
| Merenkutsuja | +28 prosenttiyksikköä tuplaiskun mahdollisuuteen | −15 % maksimi-HP |
| Ajanhaaroittaja | Jokainen osuva perusisku on kriittinen | 30 %:n hutiriski jokaiselle perusiskulle |

HP-haitat kerrotaan keskenään ennen lopullista pyöristystä. Esimerkiksi kahdesta haitasta −20 % ja −15 % jää 68 % lasketusta maksimi-HP:sta. Maksimi on aina vähintään 1 HP. Prosenttiyksikköinä ilmoitetut haitat vähennetään käyttäjän omasta todennäköisyydestä ennen tavanomaista pelaajakohtaista kattoa. Ajanhaaroittajan taattu kriittinen osuma ohittaa kriittisen osuman todennäköisyysrajan.

Hutiriski arvotaan palvelimella erikseen perusiskuille ja tuplaiskuille. Huti ei tee vahinkoa eikä lataa ultimatea osumasta. Ultimate säilyttää oman osumissääntönsä. Seurueaurat määräytyvät raidin lukitusta kokoonpanosta. Saman auran vahvin arvo lasketaan kerran. HP-haitta kuuluu aina kortin käyttäjälle. Raidipaikan HP lukitaan liittyessä, ja tallennetut kaksintaistelut toistetaan alkuperäisestä tapahtumalistasta.

Tarkista, että Ajanhaaroittajan huti nollaa vahingon raidissa, sen osuma on kriittinen raidissa ja kaksintaistelussa, Yöbrokadi pienentää vain käyttäjän maksimi-HP:ta ja kaikki Unique-varusteet näyttävät sekä edun että haitan. Aja `node --test server/rarity-perks.test.mjs server/party-auras.test.mjs server/duels.test.mjs`.
