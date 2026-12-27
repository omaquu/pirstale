// Editorial layer only: the chronicle owns order, completion and rewards. Both
// path-43 orders use these IDs (the chest chapter moves in older saves).
import {lesson46} from './lesson46.mjs';
import { cards, leaders } from './combat.mjs';
import { items, lines, prices } from './data.mjs';
import { plans, activeSite } from './plant.mjs';
import { cost } from './idle.mjs';
import { buildTime, remaining, lots } from './depot.mjs';
import { duration, free, armyLimit, canFight } from './recruit.mjs';
import { copies43, SPEAR43 } from './recruit43.mjs';
import { reserve42 } from './roster42.mjs';
import { wallLevels39 } from './fort39.mjs';
import { terms } from './economy42.mjs';

const stories = {
  castle: 'Kylän kello särkyi sinä yönä, kun sumu peitti rajatien. Seppä Aino ripusti sen portille ja pyysi sinua vahvistamaan kylän paalulinnakkeeksi.',
  keep: 'Hirsi hirreltä torni kohoaa. Aino sitoo narun kellon kieleen ja vetää. Portilta asti kuuluu vain vaimea kolahdus.',
  dock: 'Aino tarvitsee uutta rautaa. Joen penkasta pilkistää vanha kisko, ja sen päässä odottaa vaunu, jonka viimeinen kuorma on yhä kyydissä.',
  smelt: 'Vaunun pohjalta löytyy malmia ja nokinen nahkaesiliina. Aino tunnistaa isänsä paikanneen sen hihnan kuparilangalla.',
  freight: 'Ensimmäisen harkon kyljessä hohtaa hopeinen juova. Aino tuntee saman juovan vanhan kellon reunasta. Jossain on vielä isän kaivos.',
  recruit: 'Aino takoo raudasta kaksi keihäänkärkeä. Pajalle saapuu kaksi sisarusta, jotka tuntevat rajatien lapsuudestaan.',
  reserve: 'Vanhempi sisaruksista vannoo valansa portin luona. Hän kuuntelee hetken ja kysyy, kuka soittaisi kelloa, jos vahti näkisi tulen rinteellä.',
  rows: 'Sisarukset sopivat merkistä. Yksi lyönti kutsuu kotiin, kaksi pyytää apua. Nuorempi sitoo keihääseensä punaisen nauhan ja nousee satulaan.',
  ride: 'Portti aukeaa ensi kertaa pitkään aikaan. Punainen nauha katoaa usvaan, mutta märässä maassa näkyy kahdet syvät kärrynurat.',
  pack: 'Vanhan kuljetuskirjan välistä putoaa vaskiavain. Sen perään on kaiverrettu pieni kello, samanlainen kuin kuljettajien arkuissa.',
  mine: 'Kaivosaukon yllä riippuu ruosteinen kello. Sen reunassa kulkee hopeinen juova. Vartijat vetävät portin kiinni nähdessään punaisen nauhan.',
  care: 'Louhijat ovat valvoneet kaksi yötä tulvavettä pumpaten. Vanhin ojentaa sinulle piirroksen. Se näyttää, miten kellon halkeama saadaan umpeen.',
  frontier: 'Aino lyö korjattua kelloa kerran. Hetken päästä rajalta kantautuu vastaus. Nyt tiedät, kuinka kauas kylän ääni kantaa.',
};

export const goal44 = q => ({
  castle: 'Kylä (T1) → T2: aloita päivitys.',
  keep: 'Odota, että kylän päivitys valmistuu.',
  recruit: 'Kouluta yksi joukko valmiiksi.',
  rows: 'Kokoa puolustus ja retkijoukko.',
  pack: 'Hanki uusi Beast- tai Soldier-pakka.',
  frontier: 'Valtaa linna tai rakenna muuri.',
}[q.id] ?? q.step);

const amount = { gold: 'kuparia', ore: 'malmia', ingots: 'harkkoa', herb: 'yrttiä',
  potion: 'juomaa', food: 'evästä', shards: 'sirpaletta', crystal: 'voimakidettä', seal: 'sinettiä' };
const amountLabel = (key,n) => `${n} ${n === 1 ? items[key].toLowerCase() : amount[key]}`;
function prizes(g, q) {
  const loot = Object.entries(q.loot).map(([key, n]) => ({key, n, label: amountLabel(key,n)}));
  const copies = q.id === 'keep' && copies43(g);
  if (copies) loot.unshift({ key: 'spear', n: copies, label: `Keihäsmies × ${copies}` });
  return [...loot, { key: 'xp', n: q.xp, label: `${q.xp} XP` }];
}
const upgrade = cost({level:{castle:1}, towers:{}}, 'castle');
const time = (k, n = 1) => remaining(buildTime(k, n));
const wall = wallLevels39[0];
const smelt = lines.smelt;
const train = { cta: 'Värvää', page: 'train41' };
const troops = { cta: 'Avaa reservi', page: 'drawer43' };

// Only show the countdown for work that can advance the selected lesson.
// Local time never unlocks the button: the next snapshot must mark it done.
export function timer44(g, id) {
  if (g.chronicle.done[id]) return;
  if (['keep', 'dock', 'smelt', 'frontier'].includes(id)) {
    const k = id === 'keep' ? 'castle' : id === 'frontier' ? 'walls' : id;
    return activeSite(g, k)?.end;
  }
  if (id === 'pack' && g.terms42.chest > g.last) return g.terms42.chest;
  if (id === 'recruit') return g.chronicle.firstDue ?? g.drills[0]?.next;
  if ((id === 'rows' || id === 'reserve') && g.drills.length) {
    const count = cards.reduce((n,_,i) => n + reserve42(g,i), 0);
    const post = g.posts42.find(p => p.scout === g.leader);
    const missing = id === 'reserve' ? 1 : Number(!post?.army.length) + Number(!g.army.length);
    if (count < missing) return g.drills[0].next;
  }
  if (id === 'freight' && g.jobs.smelt && g.on.smelt && !Object.keys(lines).some(k => lots(g, k))) {
    const stride=g.strategy46?60:1;
    return g.last - g.partial + ((smelt[1] - g.phase.smelt)*stride-g.tick%stride)*5000;
  }
}
const clocks = { keep: 'T2', dock: 'Kuormapiha', smelt: 'Sulatto', frontier: 'Muuri',
  pack: 'Seuraava arkku', freight: 'Seuraava erä', recruit: 'Ensimmäinen joukko', rows: 'Koulutus', reserve: 'Koulutus' };

export function chapter44(g, q, base, now) {
  const id = q.id, post = g.posts42.find(p => p.scout === g.leader) ?? g.posts42[0];
  const p = { ...base, story: stories[id], goal: goal44(q), prizes: prizes(g, q) };
  const job = g.drills[0];
  switch (id) {
    case 'castle':
      p.steps = [
        `Avaa Kylä ja valitse Päivitä → T2. Hinta: ${upgrade.ore} malmia ja ${upgrade.ingots} harkkoa.`,
        `Työ kestää ${time('castle', 2)}. Lunasta kupari ja kokemuspisteet (XP) heti työn alettua.`,
        `${leaders[post?.guard]?.name ?? 'Puolustaja'} jää puolustajaksi. ${leaders[g.leader]?.name ?? 'Retkisankari'} johtaa retkeä. Kumpikin tarvitsee joukkoja.`,
      ];
      if (p.page === 'house') {
        p.cta = 'Avaa Kylä';
        p.note = `Varastossa ${amountLabel('ore',g.stock.ore)} ja ${amountLabel('ingots',g.stock.ingots)}`;
      }
      break;
    case 'keep':
      p.steps = [
        `Päivitys kestää ${time('castle', 2)} myös pelin ollessa suljettuna. Vuoron lopetus ei nopeuta työtä.`,
        'Rakenna sillä välin maksuton Kuormapiha. Sen jälkeen voit jo rakentaa Sulaton.',
        g.recruit43 ? 'T2-palkinto täydentää Keihäsmies-kortit kolmeen. Voit värvätä kaksi sotilasta. Kaikki kortit säilyvät.' : 'Palaa kirjaan työn valmistuttua ja lunasta malmi Sulattoa varten.',
      ];
      if (p.target === 'castle') p.cta = 'Avaa Kylä';
      if (!activeSite(g, 'castle')) p.note = 'Aloita ensin kylän päivitys.';
      break;
    case 'dock':
      p.steps = [
        `Avaa Kuormapiha ja valitse Rakenna. Työ on maksuton ja kestää ${time('dock')}.`,
        'Odota pihan valmistumista. Sen ei tarvitse saada kuormaa, jotta voit lunastaa kuparit.',
        'Kun valtaat kaivoksen, kerää pihalta malmi tai sirpaleet. Sulaton voit rakentaa jo ennen retkeä.',
      ];
      break;
    case 'smelt':
      p.steps = [
        `Valitse Sulatto → Rakenna. Hinta on ${plans.smelt[1].gold} kuparia ja rakennusaika ${time('smelt')}.`,
        `Odota työn valmistumista. Sulatto ottaa varastosta ${smelt[2].ore} malmia yhtä harkkoa varten.`,
        'Jätä tuotanto käyntiin. Lunasta lisää malmia, kun Sulatto on valmis.',
      ];
      break;
    case 'freight':
      p.steps = [
        `Napauta erämerkkiä tai valitse Kerää erät. Merkki 3/6 tarkoittaa kolmea valmista erää kuudesta.`,
        `Sulaton erä kestää ${smelt[1] * 5} ${g.strategy46?'min':'s'}. Jos tuotanto pysähtyy, tarkista malmi ja valitse Käynnistä.`,
        'Myös automaattikeruu ja muiden rakennusten erät kelpaavat. Yrttitarha ei tarvitse raaka-aineita.',
      ];
      break;
    case 'recruit': {
      const available = free(g, SPEAR43);
      p.steps = [
        'Avaa Värvää. Ensimmäinen kortti avaa lajin. Jokainen lisäkortti antaa paikan yhdelle yksikölle.',
        g.recruit43 ? `Valitse Keihäsmies. Aseta määräksi ${available === 1 ? '1' : '2'} ja paina Kouluta. Ensimmäinen valmistuu ${remaining(duration(SPEAR43))} kuluttua ja riittää tähän tehtävään.` : 'Valitse määrä ja Kouluta. Odota, että ensimmäinen joukko valmistuu reserviin.',
        'Kaikki kortit säilyvät. Jos joukko kaatuu, kouluta se uudelleen samasta lisäkappaleesta.',
      ];
      if (g.recruit43 && available && !job) {
        Object.assign(p, train, { target: undefined });
        p.note = `Keihäsmies · ${available} vapaana · ${remaining(duration(SPEAR43))} / kpl`;
      }
      if (p.target === 'castle') p.cta = 'Avaa Kylä';
      if (job) p.steps[1] = `${cards[job.type].name} on jo jonossa. Joukot valmistuvat yksi kerrallaan reserviin. Ensimmäinen riittää.`;
      break;
    }
    case 'reserve':
      p.steps = [
        'Avaa Reservi. Vedä valmis ryhmä Linna-rivin vapaaseen paikkaan. Myös Retki-rivi kelpaa.',
        'Voit myös napauttaa ensin korttia ja sitten paikkaa. Pelkkä reservissä odottaminen ei riitä.',
        'Jos reservi on tyhjä, odota koulutuksen loppua tai valitse Värvää ja kouluta uusi joukko.',
      ];
      break;
    case 'rows':
      p.steps = [
        'Siirrä reservistä ryhmä kummallekin riville. Linna puolustaa kotia ja Retki lähtee kartalle.',
        g.recruit43 ? 'Pidä molemmilla ryhmä. Jos keihäsmiehet ovat samassa pinossa, vedä pino tyhjälle riville.' : 'Myös saman ryhmän siirto riviltä toiselle käy. Pelkkä järjestyksen vaihto ei riitä.',
        `Kaupungilla on nimetty puolustaja ja yksi retkisankari. Riville mahtuu ${armyLimit} lajia.`,
      ];
      break;
    case 'ride':
      p.steps = [
        'Avaa retkikartta. Valitse viereinen vapaa ruutu ja paina Ratsasta. Myös kaksoisnapsautus käy.',
        g.strategy46?'Päivän matkat näyttää sankarien omat liikepisteet (LP). Ne palautuvat automaattisesti 24 h välein Kätkön perustamisesta. Tiellä pääset pidemmälle.':'Lumi ja lätäköt vievät lisää liikepisteitä (LP). Lepää eväällä tai lopeta vuoro. Myös viholliset liikkuvat.',
        'Saatko hälytyksen? Valitse Puolusta. Kotiväki taistelee oman sankarinsa johdolla, eikä retken tarvitse palata.',
      ];
      p.note = `${g.ap} LP · ${amountLabel('food',g.stock.food)}`;
      break;
    case 'pack':
      p.steps = [
        'Valitse kartalta aarrearkku. Ratsasta sen luo tai valitse vieressä Kerää.',
        `Toinen tapa: Pakkakammio → Lunasta arkku. Saat maksuttoman pakan ${terms.chestHours} tunnin välein.`,
        'Vanhan pakan avaaminen ei riitä. Avaa uusi pakka Pakkakammiossa, niin näet saamasi kortit.',
      ];
      break;
    case 'mine':
      p.steps = [
        'Valitse vieras kaivos tai kideluola ja paina Valloita. Voita vartijat. Valitse sankarin vuorolla taito ja kohde.',
        'Kerää rautakaivoksen malmi tai kidelouhoksen sirpaleet Kuormapihalta. Kideluola vie voimakiteet varastoon.',
        'Jos ryhmä kaatuu, kortit säilyvät. Kouluta joukko uudelleen ja siirrä se reservistä Retki-riville.',
      ];
      if (!canFight(g)) Object.assign(p, cards.some((_, i) => reserve42(g, i)) ? troops : train);
      break;
    case 'care':
      p.steps = [
        `Valitse Huolto → Hoida kaivostyöläiset. Yksi juoma tehostaa tuotantoa ${terms.careBonus} % (${terms.mealHours} tuotantotuntia).`,
        `Varaa yksi eväs linnaa kohti ${terms.mealHours} tuotantotunnin välein. Tee yrteistä eväitä Keittiössä ja juomia Apteekissa.`,
        `Lisälinna maksaa ${terms.rentPerDay} kuparia reaalipäivässä. Ruoka- ja verorästit hidastavat kaivoksia.`,
      ];
      if (!g.stock.potion) p.note = `Juoma maksaa ${prices.potion} kuparia · sinulla ${g.stock.gold}`;
      break;
    case 'frontier':
      p.steps = [
        'Varaa vapaa sankari puolustajaksi. Valitse vieras linna → Valloita. Murra portti ja voita puolustajat.',
        `Tai valitse Muurit → Rakenna muuri. ${wall.name}: ${wall.cost.ore} malmia, ${wall.cost.ingots} harkkoa ja ${remaining(wall.minutes*60000)}. Odota valmistumista.`,
        'Hälytyksen tullen valitse Puolusta ja käynnistä taistelu itse. Nimetty puolustaja johtaa Linna-riviä.',
      ];
      break;
  }
  p.due = timer44(g, id);
  if (p.due) p.note = now >= p.due ? 'Tarkistetaan valmistumista…' : clocks[id];
  return g.strategy46 ? lesson46(g,id,p) : p;
}