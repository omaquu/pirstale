import { wardPower43 } from './province43.mjs';
import { lesson43 } from './quest43.mjs';
import { chapter44 } from './quest44data.mjs';
import terms from './terms42.json' with { type: 'json' };
import { freeHero } from './roster42.mjs';
import { lines, prices, recipes } from './data.mjs';
import { plans, built } from './plant.mjs';
import { wallLevels39 } from './fort39.mjs';
import { around, coords, isMine, yield39 } from './land.mjs';
import { known } from './vision.mjs';
import { cards } from './combat.mjs';
import { free, duration } from './recruit.mjs';
import { remaining, lots, buildTime } from './depot.mjs';

// Quantities here describe one recipe, not an estimate of a partly supplied workshop.
const batch = (k) => {
  const [, ticks, inputs, outputs] = lines[k];
  return { title: `${plans[k][0]}  ·  T1  ·  ${ticks * 5} s / erä`, inputs, outputs };
};
const vein = (kind) => {
  const { amount, period } = yield39(kind);
  return `${amount} / ${period === 60 ? 'min' : period + ' s'}`;
};
const wall = wallLevels39[0];
const cook = lines.cook[2];
const beast = Math.round(100 * terms.beastShare);
const goods = {
  ore: {
    source: `Valtaa rautakaivos (${vein('ore')}). Kerää kuorma Kuormapihalta.`,
    use: `Sulata harkoiksi tai kehitä vallattua linnaa. ${wall.name} vaatii ${wall.cost.ore} malmia ja ${wall.cost.ingots} harkkoa.`,
    recipe: batch('smelt'),
    map: true,
  },
  ingots: {
    source: `Sulatto tekee harkon ${lines.smelt[2].ore} malmista. Kerää valmis erä.`,
    use: `Kehitä vallattuja linnoja, rakenna muureja ja torneja tai tee voimakiteitä.`,
    recipe: batch('forge'),
  },
  shards: {
    source: `Valtaa kidelouhos (${vein('shards')}). Kerää erät Kuormapihalta.`,
    use: `Käytä sirpaleita Kidepajassa voimakiteisiin tai Hiillos-riimuun.`,
    recipe: batch('forge'),
    map: true,
  },
  crystal: {
    source: `Kidepaja tai vallattu kideluola (${vein('cave')} suoraan varastoon).`,
    use: `Kehitä vallattuja linnoja tai tee Kidepajassa Kallio-, Tuuli- ja Hiillos-riimuja.`,
    recipe: batch('forge'),
    map: true,
  },
  herb: {
    source: `Yrttitarha tuottaa ${lines.grove[3].herb} yrttiä ilman raaka-aineita (${lines.grove[1] * 5} s / erä, T1).`,
    use: `Keittiö käyttää evääseen ${cook.herb} yrttiä. Apteekki keittää kolmesta yrtistä hoitojuoman.`,
    recipe: batch('brew'),
  },
  potion: {
    source: `Kerää Apteekista tai käy kartan lähteellä (+2 juomaa).`,
    use: `Parantaa taistelussa enintään 18 HP. Huollossa yksi juoma tehostaa kaivoksia ${terms.careBonus} % (${terms.mealHours} tuotantotuntia).`,
    recipe: batch('brew'),
  },
  food: {
    source: `Kerää Keittiöstä. Yksi eväs vaatii ${cook.herb} yrttiä Yrttitarhasta tai torilta.`,
    use: `Linnaväki syö yhden per linna ${terms.mealHours} tuotantotunnin välein. Kartalla Lepää palauttaa liikkeen ja antaa 6 lisäpistettä.`,
    recipe: batch('cook'),
    map: true,
  },
  gold: {
    source: `Myy torilla, lunasta tehtäväpalkintoja tai torju merkkitulen aaltoja linnan puolustajilla.`,
    use: `Maksa ostokset ja lisälinnojen ylläpito: ${terms.rentPerDay} kuparia / reaalipäivä. Verorästi hidastaa kaivoksia ${terms.shortfall} %.`,
    recipe: { title: 'Tori  ·  yhden yrtin osto', inputs: { gold: prices.herb }, outputs: { herb: 1 } },
  },
  seal: {
    source: `Valtaa uusi rajalinna. Avaa Puolustus → Linnojen kehitys ja suoja.`,
    use: `Valitun linnan seuraavassa piirityspuolustuksessa jokainen ryhmä saa +${wardPower43} kilpeä. Vala kuluu eikä muuta sankarin arvoja.`,
    recipe: { title: recipes.ward43[0], inputs: recipes.ward43[1], outputs: { shield: 1 } },
    map: true,
  },
};
export function resourceInfo42(key) {
  const price = prices[key];
  const market = price
    ? `Tori  ·  osta ${price} / myy ${Math.floor(price / 2)} kuparia`
    : key === 'gold'
      ? 'Kätkön valuutta · Mirellalla käytetään tilikultaa'
      : 'Ei torikaupassa';
  return { ...goods[key], market };
}

// Only name targets already discovered by this player. Recompute on a new snapshot,
// never generate a route, move the party or reveal fog while painting the guide.
let cached, revision, nearby;
function landmark(g, kind) {
  if (g !== cached || revision !== g.rev) {
    const [x, y] = coords(g.at);
    const dist = (p) => Math.hypot(p.x - x, p.y - y);
    nearby = around(x, y, 18, 18, g.seed)
      .filter((p) => known(g, p.x, p.y) && g.owners[p.id] !== 'player')
      .sort((a, b) => dist(a) - dist(b));
    cached = g;
    revision = g.rev;
  }
  return nearby.find((p) => {
    if (kind === 'mine' || kind === 'win') return isMine(p);
    if (kind === 'fort') return p.kind === 'fort';
    if (kind === 'pack') return p.kind === 'chest' && !g.treasures.includes(p.id);
    return ['well', 'wreck', 'chest'].includes(p.kind) && !g.treasures.includes(p.id);
  });
}

// The last line of each lesson is a live cue. Short goals can be done in advance.
export function lesson42(g, q, now = g.last) {
  if (g.chronicle?.path === 43) return chapter44(g, q, lesson43(g, q.id, landmark, now), now);
  let { page, cta } = q;
  let target;
  const route = (id) => {
    page = 'map';
    target = landmark(g, id);
    cta = target ? 'Näytä reitti' : 'Retkikartalle';
    return target
      ? `${target.name}  ·  ${target.id}  ·  ${g.ap} LP`
      : 'Ei tunnettua kohdetta. Ratsasta kohti sumun reunaa.';
  };
  const packs = `${g.packs} Beast  ·  ${g.soldierPacks || 0} Soldier`;
  const packed = g.packs || g.soldierPacks;
  const chest = g.terms42?.chest <= g.last;
  const lesson = (symbol, steps, note) => ({ symbol, steps, note, page, cta, target });
  switch (q.id) {
    case 'market':
      return lesson(
        'scale',
        [
          `Etsi torilta Yrtti (tarvittaessa Lisää ›). Osta yksi ${prices.herb} kuparilla.`,
          `Voit myös myydä yrtin. Saat ${Math.floor(prices.herb / 2)} kuparin.`,
          'Sulje kauppa. Avaa tehtäväopas ja lunasta palkinto.',
        ],
        `Varastossa ${g.stock.gold} kuparia  ·  ${g.stock.herb} yrttiä`,
      );
    case 'build': {
      const existing = 'grove' in g.plots;
      return lesson(
        'castle',
        [
          existing
            ? 'Valitse tyhjä tontti tai avaa valmis rakennus.'
            : `Valitse Yrttitarha (${plans.grove[1].gold} kuparia) tai maksuton Kuormapiha.`,
          'Tarkista hinta ja aika. Valitse Rakenna tai Päivitä.',
          'Työmaa jatkuu itsestään. Voit lähteä heti retkelle.',
        ],
        existing
          ? 'Myös rakennuksen päivitys kelpaa.'
          : `Yrttitarhan rakennusaika: ${remaining(buildTime('grove', 1))}`,
      );
    }
    case 'pack':
      return lesson(
        'cards',
        [
          packed
            ? 'Valitse Pakkakammiossa Avaa Beast tai Avaa Soldier.'
            : chest
              ? 'Valitse Lunasta arkku ja avaa saamasi pakka.'
              : 'Etsi kartalta arkku ja ratsasta sen luo. Avaa saatu pakka.',
          'Kaikki kortit säilyvät. Jokainen lisäkortti avaa yhden paikan joukoissa.',
          `Pakkapalkinnot: ${beast} % Beast ja ${100 - beast} % Soldier. Mirellalla maksuväline on tilikulta.`,
        ],
        packed ? packs : chest ? 'Linnan arkku on valmis.' : route('pack'),
      );
    case 'recruit': {
      const soldier = cards.findIndex((c, id) => c.kind === 'Soldier' && free(g, id) > 0);
      const i = soldier >= 0 ? soldier : cards.findIndex((_, id) => free(g, id) > 0);
      let note;
      if (i >= 0) note = `${cards[i].name}  ·  ${free(g, i)} vapaana  ·  ${remaining(duration(i))} / yksikkö`;
      else if (packed || chest) {
        page = 'packs42';
        cta = 'Avaa pakat';
        note = chest ? 'Lunasta linnan arkku.' : 'Ei vapaita lisäkappaleita. Avaa pakka.';
      } else note = route('pack');
      return lesson(
        'hero',
        [
          'Avaa Värvää. Valitse laji, jolla on vapaa lisäkappale.',
          'Aseta määräksi 1 ja paina Kouluta. Kortti ei kulu. Näet jonon ja ajan alareunassa.',
          'Vasta valmis joukko voi taistella. Kaatuneen tilalle voi kouluttaa uuden.',
        ],
        note,
      );
    }
    case 'army':
      return lesson(
        'cards',
        [
          'Vaihda kahden Retki-kortin järjestystä vetämällä.',
          'Tai avaa Reservi ja vedä ryhmä Retki-riville. Linna puolustaa omilla joukoillaan.',
          'Kumpaankin mahtuu 7 lajia. Sama laji pinoutuu. Jätä retkelle ryhmä.',
        ],
        `${g.army.length}/7 lajia retkellä  ·  ${g.drills.length} koulutuserää jonossa`,
      );
    case 'ride':
      return lesson(
        'compass',
        [
          'Valitse kartalta lähellä oleva vapaa ruutu ja paina Ratsasta. Myös kaksoisnapsautus toimii.',
          g.strategy46?'Tiet säästävät LP:tä. Liike palautuu 24 tunnin välein.':'Liike kuluttaa LP:tä. Lepää eväällä tai valitse Lopeta vuoro. Myös viholliset liikkuvat vuoron vaihtuessa.',
          'Palaa Kaupunki-painikkeesta tai M-näppäimellä lunastamaan palkinto.',
        ],
        `${g.ap} LP  ·  ${g.stock.food} evästä  ·  kauden vaihtaa pelin omistaja`,
      );
    case 'treasure':
      return lesson(
        'crate',
        [
          'Valitse löytö kartalta. Jos matka on pitkä, kulje osissa painamalla Etene.',
          'Ratsasta löydölle. Jos olet jo vieressä, valitse Kerää.',
          'Arkusta saat pakan, lähteestä liikettä ja juomia. Saman löydön saa vain kerran.',
        ],
        route(q.id),
      );
    case 'win':
      return lesson(
        'sword',
        [
          'Valitse kaivos tai vihollinen. Tarkista joukot ja vahvista Valloita tai Hyökkää.',
          'Valitse komentajan vuorolla taito ja korostettu kohde. Ryhmän vuorolla valitse ruutu tai vihollinen.',
          'Voita vastustaja ja sulje tulosruutu. Myös puolustusvoitto kelpaa.',
        ],
        route(q.id),
      );
    case 'mine':
      return lesson(
        'mine',
        [
          'Valitse vieras rautakaivos, kidelouhos tai kideluola. Lähesty ja paina Valloita.',
          'Voita vartijat. Kuormapiha noutaa malmin ja sirpaleet. Kerää erät pihalta.',
          'Kideluola tuottaa voimakiteitä suoraan varastoon.',
        ],
        route(q.id),
      );
    case 'freight': {
      const ready = Object.keys(lines).find((k) => lots(g, k));
      const job = g.construction.find((j) => j.k === 'grove' || j.k === 'dock');
      let note = ready
        ? `${plans[ready][0]}  ·  ${lots(g, ready)} erää valmiina`
        : job
          ? `${plans[job.k][0]}  ·  ${remaining(job.end - g.last)}`
          : 'Erät kertyvät reaaliajassa.';
      if (!ready && !job && !built(g, 'grove') && !(built(g, 'dock') && (g.rates.ore || g.rates.shards))) {
        page = 'build';
        cta = 'Rakentamaan';
        note = 'Rakenna ensin Yrttitarha.';
      }
      return lesson(
        'crate',
        [
          'Avaa Yrttitarha tai käytä Kuormapihaa, jos olet vallannut kaivoksen. Käynnistä tuotanto, jos se on pysähdyksissä.',
          'Odota erämerkkiä. Esimerkiksi 3/6 tarkoittaa kolmea valmista erää kuudesta.',
          'Napauta merkkiä tai valitse Kerää erät. Myös automaattikeruu kelpaa.',
        ],
        note,
      );
    }
    case 'walls': {
      const job = g.construction.find((j) => j.k === 'walls');
      return lesson(
        'shield',
        [
          `Varaa ${wall.cost.ore} malmia ja ${wall.cost.ingots} harkkoa. Osta puuttuvat tarvikkeet torilta.`,
          `Valitse Muurit ja Rakenna muuri. Odota ${remaining(wall.minutes*60000)}. Pelivuoro ei nopeuta rakentamista.`,
          'Muuri antaa puolustajille alkukilven. Hoida puolustukset ennen uutta vuoroa.',
        ],
        job
          ? 'Muuri valmistuu: ' + remaining(job.end - g.last)
          : `${g.stock.ore} malmia  ·  ${g.stock.ingots} harkkoa`,
      );
    }
    case 'fort': {
      const available = freeHero(g) != null;
      if (!available) {
        page = 'heroes';
        cta = 'Sankarit';
      }
      return lesson(
        'castle',
        [
          'Varaa vapaa sankari puolustajaksi. Valitse vieras linna ja Valloita. Vie joukot portista sisään.',
          'Linnaan mahtuu yksi puolustaja ja yksi partiolainen. Vaihda heidän tehtäviään portilla.',
          `Toinen linna maksaa ${terms.rentPerDay} kuparia reaalipäivässä. Vuoron lopetus ei kuluta kuparia.`,
        ],
        available ? route(q.id) : 'Vapauta uudelle linnalle puolustaja.',
      );
    }
  }
}