import { ikiTursoCombat } from '../cards/ikiTursoCombat.mjs'
import { jackpotOddsFor, jackpotRewardsFor, jackpotCoinRainGold, jackpotGoldMatches } from '../cards/jackpotRaid.mjs'
import { officialRaidBosses, raidBosses } from '../cards/raidBosses.mjs'
import { minotaurCombat } from '../cards/minotaurCombat.mjs'
import type { JackpotOdds, JackpotRewards } from '../admin/rules'
import minotaurPortrait from '../overlay/minotaur/minotaur-front.webp'
import { rainChance, rainBonus } from '../cards/raidWeather.mjs'
import { slots, slotLabels, slotRequirements, maxUsesForTier } from '../cards/equipment.mjs'
import { tiers } from '../cards/heroes.mjs'

const elements: Record<string, string> = {
  shadow: 'varjo', ice: 'jää', gold: 'kulta', fire: 'tuli', water: 'vesi', lightning: 'salama', poison: 'myrkky',
}
const percent = (chance: number) => Math.round(chance * 100) + ' %'

const bossAttacks: Record<Exclude<keyof typeof officialRaidBosses, 'jackpot'>, [string, string][]> = {
  spider: [
    ['Seittilaukaus', 'Sitoo kohteen seittiin. Kohteen iskuvahinko pienenee 40 % kahden vuoron ajaksi.'],
    ['Myrkkypurema', 'Puree lähikohdetta ja myrkyttää tämän kahdeksi vuoroksi. Tankki voi ohjata pureman itseensä.'],
    ['Seittisade', 'Sataa koko ryhmän päälle. Ensimmäinen osuman saanut kohde voi myös jäädä seittiin.'],
  ],
  kalma: [
    ['Kiertävät pääkallot', 'Kallot kiertävät valittuja pelaajia ja voivat osua seuraavien kykyjen yhteydessä.'],
    ['Kilpiluusto', 'Kalma saa kilven, joka imee vahinkoa. Kilven vahvuus on kolmannes Kalman maksimielämästä ylöspäin pyöristettynä.'],
    ['Luupyörremyrsky', 'Luupyörre tekee vahinkoa kohteelle.'],
    ['Luurangon raapaisu', 'Luuranko syöksyy kohti pelaajaa ja raapaisee.'],
  ],
  'iki-turso': [
    [ikiTursoCombat.attack.label, 'Suuntautunut vesisuihku.'],
    [ikiTursoCombat.bite.label, 'Puree edessään olevaa kohdetta.'],
    [ikiTursoCombat.dive.label, 'Sukeltaa ja osuu palatessaan veden pinnalle.'],
    [ikiTursoCombat.sweep.label, 'Pään laaja pyyhkäisy kulkee pelaajapaikkojen yli.'],
  ],
  kitt: [
    ['Kaksoisrynnäkkö', 'K.I.T.T. kiihdyttää sivuluisussa kahta vierekkäistä pelaajaa päin, tekee vahinkoa molempiin ja voi tainnuttaa.'],
    ['Droonin savupommi', 'Drooni pudottaa savupommin, joka sokeuttaa enintään 3 hahmoa (30 % mahdollisuus lyödä ohi seuraavalla vuorolla).'],
    ['EMP Neon Pulse', 'Laajeneva EMP-pulssi osuu koko areenaan ja heikentää kaikkien pelaajien vahinkoa 15 % koko seuraavan kierroksen ajaksi.'],
    ['Suditus-pyörähdys', 'K.I.T.T. sudittaa savuavan neon-pyörähdyksen areenan keskellä tehden aluevahinkoa ja polttoa kaikille pelaajille.'],
  ],
  sandworm: [
    ['Maanjäristys (3× AoE)', 'Hiekkamato sukeltaa maan alle ja tärisyttää aavikkoa kolme kertaa peräkkäin tehden aluevahinkoa koko ryhmälle.'],
    ['Ilmasyöksy (4 kohdetta)', 'Mato hyppää korkealle ilmaan ja syöksyy enintään 4 vierekkäisen pelaajan päälle lyöden kohteet maihin.'],
    ['Kivisylky (3 kiveä)', 'Hiekkamato sylkee pyöreästä suustaan kolme terävää kivenpalaa yhteen kohteeseen peräkkäisillä osumilla.'],
  ],
  gunslinger: [
    ['Pikaveto (3 laukausta)', 'Billy the Kid vetää revolverin kotelosta ja ampuu nopeasti enintään 3 pelaajaa peräkkäin.'],
    ['Tuplalaukaus (2 kohd. · Stun 2k)', 'Ampuu molemmilla revolvereilla yhtä aikaa kahteen pelaajaan tehden vahinkoa ja tainnuttaen kohteet 2 kierrokseksi.'],
    ['Tuijotus (Pelko -30% · 5k)', 'Kylmä kaksintaistelutuijotus herättää pelkoa: pelaajat tekevät 30 % vähemmän vahinkoa seuraavien 5 kierroksen ajan.'],
    ['Tuplarevolverit (Ultimate AoE)', 'Billy the Kid vetää molemmat revolverit esiin ja tulittaa kaikkia elossa olevia pelaajia.'],
  ],
  lilith: [
    ['Veriterälehdet (Sade · AoE)', 'Veriset terälehdet satavat ylhäältä alas kaikkien pelaajien päälle tehden aluevahinkoa.'],
    ['Verikahleet (Sielulinkki · 2 kohd.)', 'Kaksi pelaajaa sidotaan yhteen 2 kierrokseksi — vahinko jaetaan molemmille (50 % jaettu vahinko)!'],
    ['Veripyörremyrsky (Kauhu & Huti)', 'Lilith leijuu korkeammalle ja maasta nousee verisiä pyörremyrskyjä: Kauhu (-25 % vahinko) ja heikennetty osumatarkkuus (30 % ohi).'],
    ['Verilätäkkö (Krit -50% · 2k)', 'Maahan jää verinen lätäkkö, joka puolittaa pelaajien kriittisten osumien mahdollisuuden 2 kierrokseksi.'],
    ['Tuplaraapaisu (Vasen → Oikea)', 'Lilith syöksyy kohteeseen ja raapaisee ensin vasemmalla ja heti perään oikealla kädellään.'],
  ],
  godzilla: [
    ['Atomisäde (Laser · 4 kohd.)', 'Selkäevät latautuvat sinisiksi ja suusta syöksee atomilaser enintään 4 pelaajan yli.'],
    ['Jättitallaus (3 kohd. · Stun)', 'Godzilla nostaa jalkansa ja tallaa murskaavasti 3 vierekkäisen pelaajan päälle tainnuttaen kohteet.'],
    ['Kerrostalon Heitto (2 kohd.)', 'Godzilla tarttuu kerrostaloon, repii siitä betonikappaleen ja heittää sen päin kahta pelaajaa.'],
    ['Titaanikarjaisu (Vahinko -30% · 3k)', 'Maata tärisyttävä karjaisu osuu kaikkiin ja heikentää pelaajien vahinkoa 30 % 3 kierrokseksi.'],
  ],
  muumipappa: [
    ['Haulikon Laukaus (3 kohd.)', 'Muumipappa tähtää musketti-haulikollaan ja ampuu leveän hauliparven enintään 3 pelaajaan.'],
    ['Mörön Tulo (Kaikki · Jäätyminen)', 'Muumilaakso pimenee ja jäätävä Mörkö liukuu pelipöydän halki jäädyttäen pelaajat!'],
    ['Piippusavu (3 kohd. · Sokeus)', 'Muumipappa puhaltaa paksun piippusavupilven, joka sokeuttaa 3 pelaajaa (30 % ohi).'],
    ['Tuplapiippu (2 kohd. · Stun)', 'Kaksipiippuinen jyräys kaataa ja tainnuttaa 2 pelaajaa rekyylin voimalla.'],
  ],
  'wow-player': [
    ['Näppäimistömurska (3 kohd. · Stun)', 'RGB-näppäimistö iskeytyy pöytään ja lentävät näppäinhatut tainnuttavat enintään 3 pelaajaa.'],
    ['Energiajuomalätäkkö (AoE · Vahinko -25%)', 'Radioaktiivisen vihreät tölkit kaatuvat pelipöydälle heikentäen pelaajien vahinkoa 2 kierrokseksi.'],
    ['Mikrofoniraivo (AoE · Pelko & Sokeus)', 'Korviahuumaava raivohuuto headset-mikrofoniin aiheuttaa kauhua ja sokeutta koko ryhmälle.'],
    ['Kuumat Pizzapalat (2 kohd. · Poltto)', 'Tulikuumat rasvaiset pizzapalat sinkoavat kahteen pelaajaan polttaen heitä 2 kierrosta.'],
  ],
  minotaur: [
    [minotaurCombat.gore.label, 'Minotaurus ryntää kohteeseen sarvet edellä.'],
    [minotaurCombat.strike.label, 'Minotaurus syöksyy kohteen eteen ja lyö raskaalla nyrkiniskulla.'],
  ],
  mimic: [
    ['Naamio (1. kierros)', 'Mimic esiintyy Onnenpottina ja häviää aina aloitteen. Jokainen lyö konetta ja vetää vivusta, mutta yksikään pyöräytys ei voita.'],
    ['Paljastus & Peilikosto', 'Kierroksen jälkeen kone avaa leukansa ja palauttaa jokaiselle pelaajalle tämän oman ensimmäisen iskun. Vain imukilpi auttaa.'],
    ['Kielenisku (1 kohde · Stun)', 'Pitkä kieli sinkoaa pelaajaan ja tainnuttaa 1 kierrokseksi.'],
    ['Ahmaisu (2 kohd. · Myrkky)', 'Mimic syöksyy eteenpäin ja haukkaa kahta vierekkäistä pelaajaa. Kuola myrkyttää 2 kierrokseksi.'],
    ['Kolikkosylky (3 kohd.)', 'Mimic sylkee kolikoita kolmeen pelaajaan.'],
    ['Kelamyrsky (Kaikki · Sokeus)', 'Kelat pyörivät hulluna ja hedelmät lentävät kaikkiin. Sokeus 2 kierrosta: joka vuorolla 50 % mahdollisuus menettää vuoro.'],
    ['Kuolema', 'Mimic avaa suunsa, sylkee palkinnot pelaajille ja jää pöydälle avonaiseksi arkuksi.'],
    ['Buffivarkaus', 'Pelaajien buffiultimatet päätyvät Mimicille: se parantuu ja vahvistuu, ja pelaajat saavat vastaavan debuffin (hyökkäys → Pelko, kriittisyys → Krit -50 %).'],
  ],
}

function jackpotGuide(odds: ReturnType<typeof jackpotOddsFor>, rewards: JackpotRewards): [string, string][] {
  return [
    ['Oma vuoro', 'Jokainen osallistuja vetää vivusta kerran. Kortti ei kulu eikä ota vahinkoa. Liity ilmoittautumisen aikana.'],
    [`Hahmopaketti (${odds.hero} %)`, `Pyöräyttäjä saa ${rewards.heroPacks} × hahmopakka.`],
    [`Ase ja varuste (${odds.gear} %)`, `Pyöräyttäjä saa ${rewards.weapons} × asekortti ja ${rewards.equipment} × varustekortti.`],
    [`Omat kolikot (${odds.gold} %)`, `Pyöräyttäjä saa symbolin mukaan ${jackpotGoldMatches.map(m => m.goldEach.toLocaleString('fi-FI')).join(' / ')} kultaa.`],
    [`Kolikkosade (${odds.coinRain} %)`, `Jokainen osallistuja saa ${jackpotCoinRainGold.toLocaleString('fi-FI')} kultaa.`],
    [`Ei voittoa (${odds.loss} %)`, 'Kelat jäävät sekaisin.'],
  ]
}

const bossPortraits: Partial<Record<keyof typeof raidBosses, string>> = {
  'iki-turso': import.meta.env.BASE_URL + 'cards/wiki/iki-turso.webp',
  spider: import.meta.env.BASE_URL + 'cards/wiki/spider.webp',
  kalma: import.meta.env.BASE_URL + 'cards/wiki/kalma.webp',
  minotaur: minotaurPortrait,
}

export const guideTitles = {
  uutta: 'Uutta · Usvavala 1.0',
  peliohje: 'Näin pelaat',
  'raid-saannot': 'Raidit ja bossit',
  'raid-tulokset': 'Palkinnot ja tulostaulu',
  kaksintaistelut: 'Kaksintaistelut',
}

export type GuideId = keyof typeof guideTitles
export function WikiGuide({ page, jackpotOdds, jackpotRewards }: { page: GuideId; jackpotOdds?: JackpotOdds; jackpotRewards?: JackpotRewards }) {
  if (page === 'uutta') return <>
    <h2>{guideTitles.uutta}</h2>
    <p><a href="#shop">Mirellan puodissa</a> on kolme pakkaa: Equipment, Arsenal ja Usvavala. Ostokiintiö uusiutuu päivittäin. Keskeneräiset pakat säilyvät kokoelmassasi odottamassa julkaisua.</p>
    <div className="wiki-pack-heading"><img src={`${import.meta.env.BASE_URL}cards/market/usvavala.webp`} alt="Usvavala"/><div><h3>Revontulten valtiattaret</h3><p>Yksi hahmo ja kaksi varustetta. Sarjassa on 12 hahmoa, joista Halla on ainoa Unique. <a href="#wiki/pakka/usvavala">Tutki pakan sisältöä</a>.</p></div></div>
    <p>Kun lähettäjä on kytkenyt Tuntilöydön päälle, löydön saajalla on 90 sekuntia kirjoittaa <b>!claim</b> chattiin. Muut voivat osallistua vasta, jos pakka vapautuu. Silloin aikaa on minuutti ja voittaja arvotaan.</p>
  </>
  if (page === 'raid-tulokset') return <>
    <h2>{guideTitles[page]}</h2>
    <p>Kun ryhmä kaataa bossin, areenalle ilmestyy arkku. Näet palkintopakkojen lentävän ne voittaneille pelaajille. Omat pakkasi voit avata <a href="#inventory">varastossa</a>.</p>
    <h3>Kuka pääsee palkintopallille?</h3>
    <p>Kolme eniten vahinkoa tehnyttä korttia nousee palkintopallille. Mukaan lasketaan omat osumat ja muille annettujen vahinkobonusten osuus. Paina korttia, jos haluat nähdä sen suurempana.</p>
    <h3>Mistä osallistumispanos tulee?</h3>
    <p>Kaikki osallistujat näkyvät palkintopallin alla, myös taistelussa kaatuneet. Panoksessa huomioidaan sinulle hyvitetty vahinko, parantamasi elämä sekä kilvellä torjumasi vahinko. Parantaja voi siis auttaa ryhmää voittoon pienelläkin vahinkoluvulla.</p>
    <p><a href="#wiki/pakat">Katso, mitä voitetuista pakoista voi löytyä</a></p>
  </>
  if (page === 'kaksintaistelut') return <>
    <h2>{guideTitles[page]}</h2>
    <ol><li>Avaa <a href="#duels">Kaksintaistelut</a> ja valitse 1–3 omaa hahmokorttia. Niiden aseet ja varusteet tulevat mukaan.</li>
    <li>Valitse vastustaja ja lähetä haaste. Voit poistua pelistä sen jälkeen.</li>
    <li>Vastustaja hyväksyy haasteen valitsemalla saman määrän kortteja. Voit seurata matsia paikan päällä tai avata sen myöhemmin otteluhistoriasta.</li></ol>
    <p>Kaksintaistelujen tulostaulusta näet pelaajien voitot sekä kokoelmien koon ja voiman.</p>
  </>
  if (page === 'raid-saannot') return <>
    <h2>{guideTitles[page]}</h2>
    <p>Raidissa pelaajat kohtaavat saman bossin yhdessä. Pöytään mahtuu 12 korttia. Jos kaikki paikat ovat varattuja, saat jonosijan seuraavalle bossille. Voit päivittää jonossa olevaa korttiasi ja säilyttää paikkasi.</p>
    <div className="wiki-bosses">{Object.values(officialRaidBosses).map(boss => <section key={boss.id} className="wiki-boss">
      {bossPortraits[boss.id as keyof typeof raidBosses] && <img src={bossPortraits[boss.id as keyof typeof raidBosses]} alt={boss.name}/>}
      <h3>{boss.name}</h3>
      <dl>
        <div><dt>Heikkoudet</dt><dd>{boss.weaknesses.map(k => elements[k]).join(', ')}</dd></div>
        <div><dt>Vastustukset</dt><dd>{boss.resistances.map(k => elements[k]).join(', ')}</dd></div>
      </dl>
      <h4>Iskut ja kyvyt</h4>
      <ul>{(boss.id === 'jackpot' ? jackpotGuide(jackpotOddsFor(jackpotOdds), jackpotRewardsFor(jackpotRewards)) : bossAttacks[boss.id as keyof typeof bossAttacks]).map(([name, description]) => <li key={name}><strong>{name}</strong> · {description}</li>)}</ul>
    </section>)}</div>
    <p><a href="#wiki/aseet">Selaa aseita ja niiden ominaisuuksia</a></p>
    <h3>Mitä sade muuttaa?</h3>
    <p>Kierroksella on {percent(rainChance)} mahdollisuus sateeseen. Silloin bossin osumat tekevät {percent(rainBonus)} enemmän vahinkoa. Voitosta jaettava kultapotti kasvaa {percent(rainBonus)}, ja jokaisella palkintopakalla on {percent(rainBonus)} mahdollisuus tuoda toinen samanlainen pakka.</p>
    <p><a href="#wiki/raid-tulokset">Lue arkun palkinnoista ja tulostaulusta</a></p>
  </>
  return <>
    <h2>{guideTitles.peliohje}</h2>
    <ol><li><strong>Valitse hahmo.</strong> Avaa <a href="#battle">Taistelu</a> ja valitse korttipajassa hahmokortti kokoelmastasi.</li>
    <li><strong>Varusta kortti.</strong> Ase määrää taisteluroolin. <a href="#wiki/aseet">Aseen korttisivulta</a> näet sen roolin ja ominaisuudet. Lisää varastostasi varusteet vapaisiin paikkoihin.</li>
    <li><strong>Lähetä kortti kierrokselle.</strong> Liity ilmoittautumisen aikana. Taistelu etenee automaattisesti ja kierroksen tapahtumat näkyvät taistelulokissa.</li>
    <li><strong>Avaa saalis.</strong> Voitetut pakat löytyvät <a href="#inventory">varastosta</a>. Avaa pakka ja kokeile saamiasi kortteja seuraavalla kierroksella.</li></ol>
    <h3>Mitkä varusteet hahmolle sopivat?</h3>
    <p>Hahmokortin harvinaisuus ratkaisee varustepaikat ja käyttöiän. Jokainen rivi avaa uuden paikan aiempien lisäksi. Jos kortin kesto loppuu, voit korjata sen korttipajassa.</p>
    <div className="wiki-table-scroll"><table><thead><tr><th>Harvinaisuus</th><th>Avautuva paikka</th><th>Käyttöikä</th></tr></thead><tbody>
      {tiers.map((tier, i) => <tr key={tier.id}><th scope="row">{tier.label}</th><td>{[...(i === 0 ? ['Ase'] : []), ...slots.filter(slot => slotRequirements[slot] === i).map(slot => slotLabels[slot])].join(', ') || 'Kaikki paikat avoinna'}</td><td>{Number.isFinite(maxUsesForTier(i)) ? maxUsesForTier(i) + ' taistelua' : 'Rajaton'}</td></tr>)}
    </tbody></table></div>
    <p><a href="#wiki/raid-saannot">Tutustu bosseihin</a> · <a href="#wiki/kaksintaistelut">Haasta toinen pelaaja</a></p>
  </>
}
