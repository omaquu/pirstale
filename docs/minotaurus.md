
# Minotaurus

Avaa `/overlay/?preview=1&arena=minotaurus` mallikatselmukseen. Koko hahmo näyttää siluetin sorkista sarviin. Pää rajaa kuonon, silmät ja sarvet. Sivu näyttää kuonon ulottuvuuden ja kintereen kulman. Hahmoa voi kiertää vetämällä tai Kierrä-painikkeella. Sarvipusku, nyrkinisku ja osuma palaavat lepoon.

## Malli

`src/overlay/minotaur/minotaur-front.webp` on mallia varten luotu materiaalitutkielma. `sculpt.ts` määrittelee ruumiinosien poikkileikkaukset, etu- ja selkäpuolen syvyydet sekä niskan, hartioiden, kuonon ja sorkkien reliefin. Tutkielman värit siirretään näytteisiin mallin koordinaattien perusteella. Sarvilla on oma avaruudellinen kasvukäyrä. Harja koostuu kalloa ja niskaa seuraavista suippenevista karvatupsuista.

Pyöreät splatit rakentavat ihon ja karvan pinnan. Kulmikkaat splatit korostavat sorkkia, vyötä ja käsivarsikääreitä. Malli käyttää yhtä GaussianActor-piirtoerää. `studioMotion.ts` sitoo näytteet 13 niveleen. Nyrkinisku lähtee hartian kierrosta ja kyynärvarsi seuraa olkavartta. Sarvipuskun liike kulkee rintakehästä niskaan ja edelleen sarviin.

## Hyväksyntä

Tarkista kuonon pituus sivulta, sorkkien halkio edestä ja sarvien kaartuminen yläviistosta. Tarkista myös kainaloiden ja kyynärvarsien liitos nyrkiniskun ojennuksessa. Hyväksytä hahmo ennen raidipöydän tai areenan rakentamista.

