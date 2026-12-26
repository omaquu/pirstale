import { lines, prices } from './data.mjs';
import { cards, leaders } from './combat.mjs';
import { free, duration, armyLimit, canFight } from './recruit.mjs';
import { freeHero, reserve42 } from './roster42.mjs';
import { activeSite, plans, built } from './plant.mjs';
import { remaining, buildTime, lots } from './depot.mjs';
import { terms } from './economy42.mjs';
import { cost } from './idle.mjs';
import { wallLevels39 } from './fort39.mjs';
import { efficiency42 } from './supply42.mjs';
import { copies43, SPEAR43 } from './recruit43.mjs';

// Read-only instructions. A link opens the actual inspector, never confirms its order.
const link = (cta, page, target) => ({ cta, page, target });
const house = key => link(plans[key][0], 'house', key);
const packs = link('Pakkakammio', 'packs42');
const train = link('Värvää', 'train41');
const stock = link('Avaa tori', 'market');
const troops = link('Avaa reservi', 'drawer43');
const lesson = (art, steps, note, action, alternative) => ({ art, steps, note, ...action, alternative });
const time = (key,n=1) => remaining(buildTime(key,n));
const { ore, ingots } = cost({ level: { castle: 1 }, towers: {} }, 'castle');
const smelt = lines.smelt, wall = wallLevels39[0];

export function lesson43(g, id, landmark, now = g.last) {
  const post = g.posts42.find(p => p.scout === g.leader) ?? g.posts42[0];
  const d = g.chronicle.done;
  const enlisted = g.recruit43;
  const guard = { hero: post?.guard }, leader = { hero: g.leader };
  const left = ms => ms > now ? remaining(ms-now) : 'Tarkistetaan…';
  const work = key => activeSite(g,key)?.end;
  const chest = g.terms42.chest <= g.last;
  const chestNote = chest ? 'Linnan arkku on valmis.' : `Linnan arkku · ${left(g.terms42.chest)}`;
  const target = kind => landmark(g,kind);
  const route = p => link(p ? 'Näytä reitti' : 'Retkikartalle', 'map', p);
  const location = p => p ? `${p.name} · ${p.id} · ${g.ap} LP` : 'Etsi uusia kohteita sumun reunalta.';
  const reserve = () => cards.findIndex((_,i) => reserve42(g,i)>0);
  const trainable = () => {
    const soldier = cards.findIndex((c,i) => c.kind === 'Soldier' && free(g,i)>0);
    return soldier < 0 ? cards.findIndex((_,i) => free(g,i)>0) : soldier;
  };
  switch (id) {
    case 'castle': {
      const missing = g.stock.ore < ore || g.stock.ingots < ingots;
      return lesson([guard, leader, 'castle2'], [
        enlisted ? `${leaders[post?.guard]?.name ?? 'Puolustaja'} jää linnaan. Kumpikin rivi alkaa tyhjänä. Sankari ei taistele yksin.` :
          `Puolustaja ${leaders[post?.guard]?.name ?? ''} johtaa Linna-riviä ja torjuu hyökkäykset kotona.`,
        `Retkijohtaja ${leaders[g.leader]?.name ?? ''} vie Retki-rivin kartalle. Molemmat ovat poissa raideista tehtävän ajan.`,
        enlisted && copies43(g) ? `Usvalinna → Päivitä T2: ${ore} malmia ja ${ingots} harkkoa, ${time('castle',2)}. Lunasta sitten Keihäsmies-kortit oppaasta.` :
          `Avaa Usvalinna ja valitse Päivitä → T2. Hinta: ${ore} malmia ja ${ingots} harkkoa. Aika: ${time('castle',2)}.`,
      ], `Varastossa ${g.stock.ore} malmia ja ${g.stock.ingots} harkkoa` + (missing ? ' · Osta puuttuvat torilta.' : ''),
      missing ? stock : link('Avaa Usvalinna','house','castle'));
    }
    case 'keep': {
      const next = !work('castle') ? 'castle' : !built(g,'dock') ? 'dock' : !built(g,'smelt') ? 'smelt' : 'castle';
      if (enlisted) return lesson(['castle2',{unit:SPEAR43},'dock'], [
        `Päivitys kestää ${time('castle',2)} myös pelin ollessa suljettuna. Vuoron lopetus ei nopeuta työtä.`,
        copies43(g) ? 'Lunasta T2-palkinto tästä. Saat kokoon kolme Keihäsmies-korttia: yhden albumiin ja kaksi koulutukseen.' :
          'Keihäsmies-kortit ovat jo kokoelmassasi. Yksi jää albumiin. Voit kouluttaa lisäkappaleet uudelleen.',
        'Pakkaa ei tarvita. Voit rakentaa maksuttoman Kuormapihan jo odottaessasi.',
      ], work('castle') ? `Linna T2 · jäljellä ${left(work('castle'))}` : 'Aloita päivitys Usvalinnassa.', house(next));
      return lesson(['castle1','castle2','dock'], [
        'Linna puolustaa vielä tasolla T1. T2 vahvistaa portin torjuntaa.',
        `Rakentaminen kestää ${time('castle',2)} myös pelin ollessa suljettuna. Vuoron lopetus ei nopeuta työtä.`,
        'Voit jo rakentaa maksuttoman Kuormapihan tai lähteä retkelle. Palaa oppaaseen lunastamaan palkinnot.',
      ], work('castle') ? `Linna T2 · jäljellä ${left(work('castle'))}` : 'Avaa Usvalinna ja aloita päivitys T2:een.', house(next));
    }
    case 'dock':
      return lesson(['dock','map39Ore','shards'], [
        `Valitse tontin + ja Kuormapiha tai avaa esikatselu tästä. Valitse Rakenna. Aika: ${time('dock')}.`,
        'Kun valtaat rautakaivoksen, vaunut tuovat malmia pihalle. Kidelouhoksesta tulee sirpaleita.',
        'Kerää kuorma erämerkistä. Tyhjä piha odottaa ensimmäistä kaivosta, mutta Sulaton voi rakentaa jo nyt.',
      ], work('dock') ? `Kuormapiha · ${left(work('dock'))}` : 'Rakentaminen ei kuluta tarvikkeita.', house('dock'), enlisted ? train : undefined);
    case 'smelt': {
      const poor = !work('smelt') && g.stock.gold < plans.smelt[1].gold;
      return lesson(['smelt','ore','forge'], [
        `Kun Kuormapiha on valmis, rakenna Sulatto. Hinta: ${plans.smelt[1].gold} kuparia. Aika: ${time('smelt')}.`,
        `Sulatto ottaa varastosta ${smelt[2].ore} malmia ja tekee harkon. Ensimmäiseen erään riittää tehtäväpalkinto.`,
        `Seuraavaksi Kidepaja yhdistää ${lines.forge[2].ingots} harkkoa ja ${lines.forge[2].shards} sirpaletta voimakiteeksi.`,
      ], work('smelt') ? `Sulatto · ${left(work('smelt'))}` : poor ? 'Myy tavaraa torilla.' : `Varastossa ${g.stock.gold} kuparia`,
      !built(g,'dock') ? house('dock') : poor ? stock : house('smelt'));
    }
    case 'freight': {
      const ready = lots(g,'smelt') ? 'smelt' : Object.keys(lines).find(k => lots(g,k));
      const missing = !ready && !built(g,'smelt');
      const factory = built(g,'dock') ? 'smelt' : 'dock';
      const low = !ready && !g.jobs.smelt && g.stock.ore < smelt[2].ore + g.keep.ore;
      const note = missing ? `Rakenna ensin ${plans[factory][0]}.` : ready ? `${plans[ready][0]} · ${lots(g,ready)} erää valmiina` : !g.on.smelt ? 'Käynnistä Sulatto.' :
        low ? (g.keep.ore ? 'Napauta malmin suojavara nollaan.' : 'Osta malmia torilta.') : 'Odota ensimmäistä erämerkkiä.';
      return lesson(['smelt','ingots','grove'], [
        `Sulatto aloittaa itse. Jos olet pysäyttänyt sen, valitse Käynnistä. T1: yksi harkko / ${smelt[1]*5} s.`,
        'Napauta erämerkkiä tai valitse Kerää erät. Esimerkiksi 3/6 tarkoittaa kolmea erää kuudesta.',
        'Myös muiden rakennusten erät ja automaattikeruu kelpaavat. Yrttitarha ei tarvitse raaka-aineita.',
      ], note, missing ? house(factory) : low && g.on.smelt
        ? g.keep.ore ? link('Suojavarat','reserve') : link('Osta malmia','item','ore')
        : house(ready ?? 'smelt'));
    }
    case 'pack': {
      const p = target('pack');
      return lesson(['pack42Beast','pack42Soldier','gold'], [
        'Valitse kartalta aarrearkku. Ratsasta sen luo tai paina Kerää vieressä. Pelkkä pakan avaaminen ei riitä.',
        `Toinen tapa: Pakkakammio → Lunasta arkku (${terms.chestHours} h). Saat Beast- tai Soldier-pakan. Aiempi löytö lasketaan.`,
        'Avaa pakka Pakkakammiossa. Mirellalla käytetään tilikultaa. Kupari kuuluu Kätköön.',
      ], chestNote, chest ? packs : route(p), chest ? route(p) : packs);
    }
    case 'recruit': {
      const job = g.drills[0], i = job?.type ?? trainable();
      const note = job ? `${cards[i].name} · jäljellä ${left(job.next)}` : i>=0 ? `${cards[i].name} · ${free(g,i)} vapaana · ${remaining(duration(i))} / kpl` :
        g.packs || g.soldierPacks ? 'Avaa pakka löytääksesi lisäkappaleita.' : chestNote;
      if (enlisted) return lesson([{unit:SPEAR43},'castle2',guard], [
        'Ensimmäinen Keihäsmies-kortti jää albumiin. T2-palkinnon jälkeen voit kouluttaa kaksi ilman pakkaa.',
        `Valitse Värvää → Keihäsmies. Nosta määrä painikkeella + kahteen ja paina Kouluta. Aika: ${remaining(duration(SPEAR43))} / kpl.`,
        'Joukot valmistuvat yksi kerrallaan reserviin. Siirrä ensimmäinen linnaan ja toinen retkelle.',
      ], i>=0 ? note : 'Lunasta ensin linnan T2-palkinto.', i>=0 ? train : house('castle'));
      return lesson(['pack42Soldier',{unit:i<0 ? 24 : i},'castle2'], [
        `Avaa halutessasi pakka ensin. Ensimmäinen kortti jää albumiin. Vain ylimääräiset kappaleet voi kouluttaa.`,
        'Valitse Värvää ja laji, jolla on vapaita kortteja. Valitse määrä ja paina Kouluta.',
        'Odota ensimmäisen koulutuksen loppuun. Joukko menee reserviin. Kaatuneen tilalle voi kouluttaa uuden.',
      ], note, i>=0 ? train : packs, i>=0 ? packs : route(target('pack')));
    }
    case 'reserve': {
      const i=reserve(), spare = [post,g].find(h => h?.army.length>1);
      const job = g.drills[0];
      return lesson([{unit:i<0 ? 24 : i},guard,leader], [
        'Avaa Reservi pöydän laidasta. Jos se on tyhjä, kouluta joukko tai vedä yksi ryhmä takaisin reserviin.',
        'Vedä reservistä ryhmä Linna-rivin vapaaseen paikkaan. Myös Retki-rivi kelpaa.',
        'Voit myös napauttaa ensin korttia ja sitten paikkaa. Jätä kummallekin riville ainakin yksi ryhmä.',
      ], i>=0 ? `${cards[i].name} · reservissä ${reserve42(g,i)}` : job ? `Koulutus · ${left(job.next)}` : 'Reservi on tyhjä.',
      i>=0 ? troops : job || trainable()>=0 ? train : spare ? troops : packs,
      i<0 && spare ? link('Näytä joukot','army') : undefined);
    }
    case 'rows':
      if (enlisted) {
        const job = g.drills[0], ready = reserve()>=0;
        const split = [post,g].some(h => h?.army.length>1 || h?.troops42[h.army[0]]>1);
        const cue = ready || split ? `Linna ${post?.army.length ?? 0}/${armyLimit}   ·   Retki ${g.army.length}/${armyLimit}` :
          job ? `${cards[job.type].name} · jäljellä ${left(job.next)}` : 'Kouluta toinen joukko.';
        return lesson([guard,leader,{unit:SPEAR43}], [
          'Pidä yksi ryhmä linnassa ja toinen retkellä. Jos toinen vielä harjoittelee, odota sen valmistumista.',
          'Siirrä toinen keihäsmies reservistä tyhjälle riville. Jos molemmat ovat samalla rivillä, vedä pino tyhjälle riville.',
          `Kummallekin riville mahtuu ${armyLimit} lajia. Sama laji pinoutuu. Lisää kortteja saat arkuista.`,
        ], cue, ready ? troops : split ? link('Näytä joukot','army') : train);
      }
      return lesson([guard,leader,{unit:g.army[0] ?? 24}], [
        'Vedä yksi ryhmä Linna-riville ja toinen Retki-riville. Voit myös siirtää saman ryhmän takaisin.',
        `Molemmilla riveillä on ${armyLimit} paikkaa. Sama laji yhdistyy pinoksi, kunnes pino on täynnä.`,
        'Täydellä rivillä pudotus toisen lajin päälle vaihtaa ryhmät. Pelkkä järjestyksen vaihto ei riitä.',
      ], `Linna ${post?.army.length ?? 0}/${armyLimit} ${d.toCastle ? '✓' : '· siirrä'}    Retki ${g.army.length}/${armyLimit} ${d.toParty ? '✓' : '· siirrä'}`,
      reserve()>=0 ? troops : g.army.length>1 || post?.army.length>1 ? link('Näytä joukot','army') : train);
    case 'ride':
      return lesson([leader,'food','castle2'], [
        'Valitse lähellä oleva vapaa ruutu ja paina Ratsasta. Myös kaksoisnapsautus toimii.',
        'Lumi ja lätäköt vievät lisäliikettä. Lepää eväällä tai lopeta vuoro. Vuoron vaihtuessa viholliset liikkuvat.',
        'Palaa kaupunkiin M-näppäimellä tai Kaupunki-painikkeesta. Lunasta palkinto oppaasta.',
      ], `${g.ap} LP · ${g.stock.food} evästä · kauden vaihtaa pelin omistaja`, route());
    case 'mine': {
      const p=target('mine');
      return lesson(['map39Ore','map39Shards','map39Cave'], [
        enlisted ? `Vahvista retkeä ennen hyökkäystä. Avaa maksuton arkku ${terms.chestHours} h välein ja kouluta lisäkappaleet.` :
          'Valitse vieras kaivos ja paina Valloita. Voita vartijat. Komentajan vuorolla valitse taito ja kohde.',
        'Rautakaivos tuottaa malmia ja kidelouhos sirpaleita. Kerää kuormat Kuormapihalta ja jatkojalosta ne.',
        enlisted ? 'Valitse kaivos → Valloita. Voita vartijat. Jos joukko kaatuu, voit kouluttaa sen uudelleen.' :
          'Kideluola tuottaa voimakiteitä suoraan varastoon. Kehitä rajalinnoja malmilla, harkoilla ja kiteillä.',
      ], canFight(g) ? location(p) : 'Täydennä ensin Retki-riviä.', canFight(g) ? route(p) : reserve()>=0 ? troops : train,
      enlisted ? packs : undefined);
    }
    case 'care':
      return lesson(['potion','food','gold'], [
        `Valitse Huolto → Hoida kaivostyöläiset. Yksi juoma tehostaa kaivoksia ${terms.careBonus} % seuraavat ${terms.mealHours} tuotantotuntia.`,
        `Varaa yksi eväs linnaa kohti ${terms.mealHours} tuotantotunnin välein. Yrttitarha tuottaa yrtit Keittiöön ja Apteekkiin.`,
        `Kotilinna on veroton. Jokainen lisälinna maksaa ${terms.rentPerDay} kuparia reaalipäivässä. Ruoka- ja verorästit hidastavat kaivoksia.`,
      ], `Kaivokset ${efficiency42(g)} % · ${g.stock.potion} juomaa · ${g.stock.food} evästä`,
      g.stock.potion ? link('Huolto','supplyDesk42') : g.stock.gold>=prices.potion ? link('Osta juoma','item','potion') : stock);
    case 'frontier': {
      const hero=freeHero(g), available=hero!=null && (!g.heroIds42 || g.heroIds42[hero]);
      const p=available && target('fort'), walls=link('Muurit','walls');
      return lesson(['castle2','ingots','seal'], [
        'Varaa vapaa sankari puolustajaksi. Valitse vieras linna ja Valloita. Murra portti ja voita puolustajat.',
        `Vaihtoehto: rakenna kotilinnaan ${wall.name}. Tarvitset ${wall.cost.ore} malmia, ${wall.cost.ingots} harkkoa ja ${wall.minutes} minuuttia.`,
        'Kehitä vallattuja linnoja kohdasta Puolustus → Linnat ja suojavalat. Vala suojaa ryhmiä yhdessä piirityksessä.',
      ], work('walls') ? `Muuri · ${left(work('walls'))}` : available ? location(p) : 'Ei vapaata puolustajaa. Rakenna muuri.',
      p && !work('walls') ? route(p) : walls, p && !work('walls') ? walls : stock);
    }
  }
}