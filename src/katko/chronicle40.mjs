import { items } from './data.mjs';
import { add, check, cost, xp } from './idle.mjs';
import { activeSite, built, lvl } from './plant.mjs';
import { coords, site } from './land.mjs';
import { checkIdle43, copies43, SPEAR43 } from './recruit43.mjs';
// Rewards and completion signals live in the authoritative run, never in the HUD.
export const chapters40 = [
  {
    id: 'market',
    name: 'Toripäivä',
    step: 'Osta tai myy yksi tavara.',
    help: 'Avaa tori ja valitse Yrtti → Osta. Yrtistä syntyy keittiössä eväitä tai apteekissa hoitojuomia.',
    cta: 'Avaa kauppa',
    page: 'market',
    commands: ['buy', 'sell', 'take'],
    loot: { gold: 6 },
    xp: 5,
  },
  {
    id: 'build',
    name: 'Mestarin vasara',
    step: 'Aloita rakennus tai päivitys.',
    help: 'Valitse + ja rakenna ensin maksuton Kuormapiha. Jos se on jo valmis, rakenna Huurretorni tai päivitä työpaja. Kello näyttää jäljellä olevan ajan.',
    cta: 'Rakentamaan',
    page: 'build',
    commands: ['build', 'upgrade'],
    loot: { ore: 6, ingots: 2 },
    xp: 10,
  },
  {
    id: 'army',
    name: 'Kokoa partio',
    step: 'Muuta joukkojen kokoonpanoa.',
    help: 'Vedä reservistä kortti sankarin riville tai siirrä ryhmä takaisin reserviin. Voit myös vaihtaa kahden kortin järjestystä. Samat sotilaat pinoutuvat, lajeja mahtuu seitsemän.',
    cta: 'Näytä joukot',
    page: 'army',
    commands: ['army', 'formation40'],
    loot: { food: 3, potion: 2 },
    xp: 15,
  },
  {
    id: 'ride',
    name: 'Sumun taa',
    step: 'Liiku retkikartalla.',
    help: 'Napauta lähellä olevaa kohdetta ja ratsasta. Kaksoisnapsautus liikuttaa suoraan. Sankarin nopeus kasvattaa matkaa, lumi ja lätäköt hidastavat. Lepää eväällä tai päätä päivä.',
    cta: 'Retkikartalle',
    page: 'map',
    loot: { shards: 4 },
    xp: 15,
  },
  {
    id: 'win',
    name: 'Ensimmäinen voitto',
    step: 'Voita taistelu.',
    help: 'Valitse vihollinen ja Hyökkää. Kartalla ratsu lähestyy itse. Käytä sankarin taitoa ja valitse kohde. Lähitaistelija kävelee ja iskee yhdellä valinnalla, jos liike riittää.',
    cta: 'Etsi kohde',
    page: 'places',
    loot: { gold: 12, herb: 6 },
    xp: 20,
  },
  {
    id: 'mine',
    name: 'Vuoren suonet',
    step: 'Valtaa kaivos tai kideluola.',
    help: 'Etsi valtaamaton louhos. Malmi ja sirpaleet kulkevat Kuormapihan kautta. Kideluola tuottaa voimakiteitä suoraan varastoon. Lippu kertoo omistajan.',
    cta: 'Näytä kohteet',
    page: 'places',
    loot: { ingots: 6, crystal: 2 },
    xp: 25,
  },
  {
    id: 'freight',
    name: 'Pyörät pyörimään',
    step: 'Kerää valmis tuotantoerä.',
    help: 'Käynnistä Yrttitarha tai Kuormapiha ja odota tuotantoa. Napauta rakennuksen erämerkkiä. Esimerkiksi 3/6 tarkoittaa kolmea valmista erää kuudesta. Myös automaattikeruu hyväksytään.',
    cta: 'Tuotantoon',
    page: 'production',
    commands: ['collect', 'collector'],
    loot: { gold: 14, shards: 6 },
    xp: 20,
  },
  {
    id: 'walls',
    name: 'Portin vartijat',
    step: 'Viimeistele muuri.',
    help: 'Valitse Muurit. Valmis muuri vahvistaa porttia ja antaa puolustajille alkukilven. Päivän päättyessä vastustajat liikkuvat. Puolusta lippujasi ennen seuraavaa päivää.',
    cta: 'Näytä muurit',
    page: 'walls',
    loot: { seal: 1, crystal: 2 },
    xp: 30,
  },
  {
    id: 'fort',
    name: 'Kaksi linnaa',
    step: 'Voita piiritys hyökkääjänä.',
    help: 'Valtaa vihollislinna. Muuri estää kulun ja suojaa nuolilta: keskity porttiin. Varusta ryhmät riimuilla ja kouluta kaatuneiden tilalle uusia joukkoja Kortit-valikosta.',
    cta: 'Lähiseudulle',
    page: 'places',
    loot: { gold: 32, seal: 2 },
    xp: 60,
  },
];
// Only new realms use the longer route. Old saves index chapters40 numerically.
const previous = Object.fromEntries(chapters40.map((q) => [q.id, q]));
export const chapters42 = [
  previous.market,
  previous.build,
  {
    id: 'pack',
    name: 'Ensimmäinen pakka',
    step: 'Avaa Beast- tai Soldier-pakka.',
    page: 'packs42',
    cta: 'Avaa pakat',
    commands: ['open42'],
    loot: { gold: 4, herb: 2 },
    xp: 5,
  },
  {
    id: 'recruit',
    name: 'Ensimmäinen värväys',
    step: 'Lisää yksi joukko koulutusjonoon.',
    page: 'train41',
    cta: 'Värvää',
    commands: ['recruit'],
    loot: { food: 2 },
    xp: 10,
  },
  previous.army,
  previous.ride,
  {
    id: 'treasure',
    name: 'Kätkö polun päässä',
    step: 'Tutki arkku, lähde tai hylky.',
    page: 'map',
    cta: 'Etsi saalista',
    loot: { potion: 2, gold: 6 },
    xp: 10,
  },
  previous.win,
  previous.mine,
  { ...previous.freight, commands: ['collect'] },
  previous.walls,
  { ...previous.fort, step: 'Valtaa vieras linna.' },
];
// Only join42 opts in. A numeric cursor from 0.40/0.42 must never change meaning.
export const chapters43 = [
  { id: 'castle', name: 'Kylän suojelijat', step: 'Aloita kylän päivitys tasolta T1 linnaan T2.', loot: { gold: 6 }, xp: 5 },
  { id: 'keep', name: 'Uusi linnansali', step: 'Odota, että linna saavuttaa T2:n.', loot: { ore: 6 }, xp: 15 },
  { id: 'dock', name: 'Kuormapiha', step: 'Rakenna Kuormapiha valmiiksi.', loot: { gold: 4 }, xp: 10 },
  { id: 'smelt', name: 'Sulaton tulet', step: 'Rakenna Sulatto valmiiksi.', loot: { ore: 4 }, xp: 10 },
  { id: 'freight', name: 'Ensimmäinen erä', step: 'Kerää valmis tuotantoerä.', commands: ['collect'], loot: { food: 2 }, xp: 10 },
  { id: 'pack', name: 'Aarrearkun salaisuus', step: 'Etsi uusi Beast- tai Soldier-pakka.', loot: { gold: 6, herb: 2 }, xp: 10 },
  { id: 'recruit', name: 'Ensimmäinen värväys', step: 'Kouluta yksi lisäkappale valmiiksi.', loot: { food: 2 }, xp: 15 },
  { id: 'reserve', name: 'Reservi palvelukseen', step: 'Vedä ryhmä reservistä riville.', loot: { herb: 4 }, xp: 10 },
  { id: 'rows', name: 'Kaksi joukkuetta', step: 'Siirrä väkeä sekä Linna- että Retki-riville.', loot: { potion: 2 }, xp: 10 },
  previous.ride,
  { ...previous.mine, loot: { ore: 6, ingots: 2, potion: 1 } },
  { id: 'care', name: 'Linnaväen huolto', step: 'Hoida kaivostyöläiset juomalla.', commands: ['care42'], loot: { gold: 12, food: 2 }, xp: 15 },
  { id: 'frontier', name: 'Rajan turva', step: 'Valtaa vieras linna tai rakenna muuri.', loot: { gold: 24, crystal: 2 }, xp: 50 },
];
// Only new accounts learn recruitment before finding a pack. Never reinterpret
// an existing book's numeric cursor, even when its path is also 43.
const enlistment43 = chapters43.filter(q => q.id !== 'pack');
enlistment43.splice(enlistment43.findIndex(q => q.id === 'ride') + 1, 0, chapters43.find(q => q.id === 'pack'));
// Only a fresh strategy book uses this order; legacy reward cursors are positional.
const firstSteps46 = ['recruit','reserve','rows','ride','pack','dock','smelt','freight','mine','castle','keep','care','frontier'];
const route46 = firstSteps46.map(id => enlistment43.find(q => q.id===id));
export const chaptersFor = g => g.strategy46?.newBook ? route46 : g.chronicle?.path === 43
  ? (g.recruit43 ? enlistment43 : chapters43) : g.realm42 ? chapters42 : chapters40;
export function newPath43(g) {
  const book = g.chronicle;
  if (!g.realm42 || !book || book.path || g.rev || book.next || Object.keys(book.done).length) return g;
  book.path = 43;
  if (lvl(g, 'castle') === 1 && !activeSite(g, 'castle')) {
    const grant = {};
    for (const [k, n] of Object.entries(cost(g, 'castle')))
      if (n > g.stock[k]) grant[k] = n - g.stock[k];
    add(g, grant);
  }
  register43(g, 'init');
  return g;
}
function register43(g, k) {
  const book = g.chronicle, d = book.done;
  checkIdle43(g, k);
  const site43 = activeSite(g, 'castle');
  if (g.recruit43) {
    // A migrated level, a day change or a client claim isn't a paid upgrade.
    if (k === 'upgrade' && site43?.to === 2) {
      d.castle = true;
      book.keepDue = site43.end;
    }
    if (book.keepDue <= g.last && lvl(g, 'castle') >= 2) d.keep = true;
  } else {
    if (lvl(g, 'castle') >= 2) d.keep = true;
    if (d.keep || site43?.to === 2) d.castle = true;
  }
  if (built(g, 'dock')) d.dock = true;
  if (built(g, 'smelt')) d.smelt = true;
  if (d.fort || g.walls > 0) d.frontier = true;
  // Count acquisition, not an inventory total. A starting pack, a well and an
  // already-opened reward must never be confused. Map chests are single-use.
  if (!d.pack && (k === 'supply42' || (k === 'travel' &&
      g.treasures.some(id => site(...coords(id), g.seed)?.kind === 'chest')))) d.pack = true;
  if (g.strategy46 && k === 'hire46') d.recruit = true;
  if (k === 'recruit' && !d.recruit) book.firstDue ??= g.drills[0].next;
  if (book.firstDue <= g.last && !(g.drills[0]?.next <= book.firstDue)) {
    d.recruit = true;
    delete book.firstDue;
  }
  if (!d.rows || !d.reserve) trackTransfers(g, k);
}

// register40 sees only accepted command names, not their payload. Compare
// deployed counts per species: a merge needn't change an army's id list, a
// full-row swap needn't change its size, and a drill can finish on the drop.
function trackTransfers(g, k) {
  const book = g.chronicle, d = book.done;
  const current = {};
  for (const [row, forces] of [g.posts42, [g, ...g.wings]].entries())
    for (const force of forces)
      for (const [id,n] of Object.entries(force.troops42)) (current[id] ??= [0,0])[row] += n;
  if ((k === 'transfer43' || (g.recruit43 && ['formation40','army'].includes(k))) && book.deployed) {
    for (const [id,[castle,party]] of Object.entries(current)) {
      const [oldCastle,oldParty] = book.deployed[id] ?? [0,0];
      if (castle + party > oldCastle + oldParty) d.reserve = true;
      if (castle > oldCastle) d.toCastle = true;
      if (party > oldParty) d.toParty = true;
    }
    if (d.toCastle && d.toParty && (!g.recruit43 || g.posts42.some(p => p.army.length &&
        (p.scout === g.leader ? g : g.wings.find(h => h.index === p.scout))?.army.length))) d.rows = true;
  }
  if (d.rows && d.reserve) delete book.deployed;
  else book.deployed = current;
}

export const uses40 = {
  ore: ['Rautakaivos → Kuormapiha', 'Sulata harkoiksi tai käytä muurien ja rakennusten päivityksiin.'],
  ingots: [
    'Sulatto: 2 malmia → 1 harkko',
    'Harkot kuluvat torneihin, muureihin, riimuihin ja voimakiteiden valmistukseen.',
  ],
  shards: [
    'Kidelouhos → Kuormapiha',
    'Kidepaja yhdistää kaksi sirpaletta ja kaksi harkkoa yhdeksi voimakiteeksi.',
  ],
  crystal: [
    'Kidepaja tai vallattu kideluola',
    'Torjunta, riimut ja korkeammat rakennustasot kuluttavat voimakiteitä.',
  ],
  herb: [
    'Yrttitarha → 2 yrttiä',
    'Apteekki kuluttaa kolme yrttiä juomaan. Keittiö tekee kahdesta yrtistä evään.',
  ],
  potion: [
    'Apteekki → hoitojuoma',
    'Paranna taistelussa tai varusta partio. Partio juo itse valitulla terveysrajalla.',
  ],
  food: [
    'Keittiö → eväs',
    'Lepää kartalla tai lähetä vapaa sankari metsästämään. Molemmat kuluttavat yhden evään.',
  ],
  gold: [
    'Tori, voitot ja torjunnat',
    'Osta torilta puuttuvat raaka-aineet, maksa automaattikeruu tai ylläpidä lisälinnoja.',
  ],
  seal: [
    'Linnan valtaus ja tehtävät',
    'Puolustus → Linnat ja suojavalat. Linnan suojavala antaa +5 kilpeä joka ryhmälle seuraavassa piirityspuolustuksessa.',
  ],
};
export function rewardText40(q, g) {
  const parts = Object.entries(q.loot).map(([k, n]) => '+' + n + ' ' + items[k]);
  if (q.id === 'keep' && copies43(g)) parts.unshift('Keihäsmies × ' + copies43(g));
  return [...parts, '+' + q.xp + ' XP'].join('   ·   ');
}
export function register40(g, k, from, formation) {
  const book = g.chronicle;
  if (!book) return;
  const d = book.done;
  for (const q of chaptersFor(g))
    if (q.commands?.includes(k) && (q.id !== 'army' || formation !== g.army.join(','))) d[q.id] = true;
  if ((k === 'travel' || k === 'assault') && from !== g.at) d.ride = true;
  if (g.realm42 && k === 'travel' && g.treasures.length) d.treasure = true;
  if (g.walls > 0) d.walls = true;
  if (g.battle?.summary38?.awarded && g.battle.result === 'Voitto' && !g.battle.practice) {
    d.win = true;
    if (!g.battle.defense) {
      if (g.battle.sideQuest) d.mine = true;
      if (g.battle.siege && (!g.realm42 || (g.battle.id !== g.home && g.owners[g.battle.id] === 'player')))
        d.fort = true;
    }
  }
  if (book.path === 43) register43(g, k);
}
export function claim40(g, id) {
  const book = g.chronicle,
    q = chaptersFor(g)[book?.next];
  // A claim can be the first command after a construction or drill deadline.
  if (book?.path === 43) register43(g, 'sync');
  check(
    g.realm40 && !g.battle && q && q.id === id && book.done[id] === true,
    'Tehtävä ei ole lunastettavissa.',
  );
  if (g.recruit43 && id === 'keep') {
    book.spears43 = copies43(g);
    g.bag[SPEAR43] += book.spears43;
  }
  add(g, q.loot);
  xp(g, q.xp);
  book.next++;
  return q.name + ' · ' + rewardText40(q, g);
}