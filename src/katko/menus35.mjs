import {revivalMenu51} from './revivalView51.mjs';
import {flagMenu51} from './flagView51.mjs';
import {wallsView49} from './wallsView49.mjs';
import {equipped49} from './artillery49.mjs';
import {heroTag47} from './city47.mjs';
import {dayMenu47} from './dayView47.mjs';
import {quote43,wardPower43} from './province43.mjs';
import {reserve42} from './roster42.mjs';
import {council43} from './council-view43.mjs';
import {bazaar42} from './bazaar42.mjs';
import {efficiency42,mealTicks} from './supply42.mjs';
import {position45} from './position45.mjs';
import {book46} from './book46.mjs';
import {stars46} from './stars46.mjs';
import {fort42} from './fort42.mjs';
import {resources42} from './guide42.mjs';
import {packShelf42,heroes42,duty42} from './court42.mjs';
import {terms,pool42} from './economy42.mjs';
import {soundOn59,toggle59} from './sound59.mjs';
import {directions52,lightInfo52} from './wayfinder52.mjs';
import {boostMenu52} from './boost52.mjs';
import {changeClock41} from './cycle41.mjs';
import { guide40 } from './guide40.mjs';
import { wallShield39 } from './siege39.mjs';
import {chestDelay44} from './surrender44.mjs';
import {defenseMenu44} from './defenseMenu44.mjs';
import { estate } from './estate36.mjs';
import { shipment, proposal46 as proposal, wallPlan46 } from './ledger36.mjs';
import { frame, rule } from './ornament36.mjs';
import { keepName45, plans, activeSite, lvl, keepers, progress, plotCount40 } from './plant.mjs';
import { items, lines, hunts, prices, recipes, perks } from './data.mjs';
import { remaining, buildTime, capacity, collectorCost, cycleTime, lots } from './depot.mjs';
import { leaders, cards, size, runes } from './combat.mjs';
import { defense, role } from './idle.mjs';
import { waiting, trained, duration, free } from './recruit.mjs';
import { budget, findProfile } from './travel35.mjs';
import { heroList } from './expedition.mjs';
import { known } from './vision.mjs';
import { wallLevels39, siteLabel39 } from './fort39.mjs';
import { coords, around } from './land.mjs';
import { tactics } from './powers.mjs';
import { hosted, demo } from './client.mjs';
import { gold, mute, mint, light } from './ink35.mjs';
export const peoples = { vale: 'Putouslaakso', elf: 'Lehtihaltiat', iron: 'Vuorikansa', ember: 'Hiilivuori' };
const goods = (bag, m = 1) =>
  Object.entries(bag)
    .map(([k, n]) => `${n * m} ${items[k]}`)
    .join(' · ') || 'Maksuton';
const cycle = (ls, a) => ls[(ls.indexOf(a) + 1) % ls.length];
export const byPlot = (g, p) => Object.keys(g.plots).find((k) => g.plots[k] === p);
export function inspect(s, p) {
  const key = byPlot(s.g, p);
  s.open(key ? 'house' : 'build', key, p);
}
// Every displayed action captures a stable card, site or offer ID, never a row number in a live list.
export function menu(s, u) {
  const { W, H, plate, button, txt, rect, hit, sprite, face } = u,
    { g, open, send, m, back } = s,
    { tab, key: i, plot: p } = m;
  const rows = [],
    row = (title, desc, fn, on = false, art) => rows.push({ title, desc, fn, on, art }),
    go = (t, k, p) => () => open(t, k, p),
    act = (k, a, b, after) => () => send(k, a, b, after),
    close = () => s.close(),
    d = defense(g),
    a = activeSite(g, i),
    n = lvl(g, i),
    b = g.battle;
  let title = '',
    sub = '',
    hero = false,
    card,
    anchor,
    compact = false;
  const openCard = (j) => go('card', j),
    stock = (k) => `${items[k]}  ×${g.stock[k]}`;
  const openReserve=()=>{
    if(g.battle||s.busy)return;
    if(s.map)s.swap();else s.close();
    s.fold40=false;s.reserveOpen43=true;s.exchange40=null;s.focus=-1;
  };
  const post=g.posts42?.find(q=>q.scout===g.leader);
  const hub42=window.parent!==window&&window.frameElement?.title==='Kätkö 0.43';
  if(g.realm42){
    if(['heroSeat43','candidate43','workshop43','assign42'].includes(tab))return council43(s,u,hub42);
    if(tab==='position45')return position45(s,u);
    if(g.strategy46&&['album46','train41'].includes(tab))return book46(s,u);
    if(tab==='train41')return fort42(s,u);
    if(tab==='resources42')return resources42(s,u);
    if(tab==='packs42'||tab==='picks')return packShelf42(s,u);
    if(tab==='heroes')return heroes42(s,u);
  }
  switch (tab) {
    case 'odds42': {
      title=i+' · kortit';sub='Painot seuraavalle nostolle · kolme korttia per pakka';
      const pool=pool42(g,i),total=pool.reduce((a,e)=>a+e.w,0);
      row(i==='Beast'?'Näytä Soldier':'Näytä Beast','Vaihda pakkasarjaa',()=>{m.key=i==='Beast'?'Soldier':'Beast';m.page=0});
      row('Mistä saan pakkoja?',`Kartta-arkut, linnat, tori ja ${terms.chestHours} tunnin arkku`,go('season42'));
      row('Unique · yksi malli sarjassa',g.strategy46?'Yksi kortti avaa lajin. Lisäkorteilla kehität tähtiä.':'Kaksi korttia mahdollistaa yhden yksikön.');
      for(const {id,w} of pool)row(cards[id].name,`${cards[id].tier}  ·  ${(w*100/total).toFixed(2)} %  ·  omia ${g.bag[id]}`,openCard(id),false,id);
      break;
    }
    case 'supplyDesk42': {
      const a=g.supply42,q=g.terms42,castles=s.seats42.length;
      title='Linnaväen huolto';sub=`Kaivosten teho ${efficiency42(g)} % · malmi, sirpaleet ja voimakiteet`;
      row('Ruokailu · '+remaining((mealTicks-g.tick%mealTicks)*5000-g.partial),`${castles} evästä / ${terms.mealHours} tuotantotuntia · varastossa ${g.stock.food}`,go('resources42','food'));
      if(a.missing)row(`Ruoki linnaväki · ${a.missing} evästä`,g.stock.food<a.missing?'Valmista eväitä tai osta torilta':'Poista ruokapula heti',g.stock.food>=a.missing?act('meal42'):go('item','food'),true);
      else row('Linnaväki on ruokittu',`Ruokapula hidastaa kaivoksia ${terms.shortfall} %.`);
      row(`Verorästi ${q.unpaid} kuparia`,q.unpaid?`−${terms.shortfall} % · myy tavaraa torilla`:'Ensimmäinen linna on veroton.',go('market'));
      const active=a.careUntil>g.tick;
      row(active?'Hoito · '+remaining((a.careUntil-g.tick)*5000-g.partial):'Hoida kaivostyöläiset · 1 juoma',`+${terms.careBonus} % / ${terms.mealHours} tuotantotuntia · varastossa ${g.stock.potion}`,active?null:g.stock.potion?act('care42'):go('item','potion'),!active);
      row('Yrttitarha → Keittiö tai Apteekki','2 yrttiä → eväs · 3 yrttiä → juoma',go('resources42','herb'));
      row('Torikauppa','Osta eväitä ja juomia tai hanki kuparia.',go('market'));
      row('Kausi ja kulut','Näytä ylläpito ja kauden vaihto',go('season42'));
      break;
    }
    case 'season42': {
      const q=g.terms42,fee=Math.max(0,s.seats42.length-1)*terms.rentPerDay;
      title=`Kausi ${q.number}`;sub='Kausi vaihtuu vain pelin omistajan päätöksellä.';
      row('Linnaväen huolto',`Kaivosten teho ${efficiency42(g)} % · ruoka ja juomat`,go('supplyDesk42'));
      row(`Ylläpito · ${fee} kuparia / vrk`,`Ensimmäinen ilmainen, muut ${terms.rentPerDay} kuparia / linna.`);
      row(`Maksettu ${q.paid} · rästissä ${q.unpaid}`,'Rästi kuitataan seuraavista kuparituloista.');
      row('Mitä säilyy?',g.strategy46?'Kortit, tähdet, sankarit ja avaamattomat pakat.':'Kortit, sankarit ja avaamattomat pakat.');
      row('Mikä alkaa alusta?','Kartta, linnat, koulutus, varastot ja kupari.');
      if(g.strategy46)row('Viikon erä','Seitsemän vuorokauden välein · varastoon mahtuu kaksi erää',go('train41'));
      else row('Työmaiden avautuminen','T2 heti · T3 1 vrk · T4 4 vrk · T5 30 vrk');
      row('Taistelusaalis',`Lisäpakka ${Math.round(terms.battleChance*100)} %, jos voitosta ei jo tullut pakkaa.`);
      row('Mirellan kauppa','Tililtä 1 kulta · yksi Beast tai Soldier / UTC-päivä',go('market'));
      row('Linnojen kehitys ja suoja','Kehitä rajalinnoja ja turvaa puolustus.',go('districts43'));
      row('Avaa pakkakammio','Sisältö, ostot ja arkun ajastin',go('packs42'));break;
    }
    case 'guide40':
    case 'goods40':
      return guide40(s, u);
    case 'defend':
    case 'yieldSite44':
      ({title,sub}=defenseMenu44(s,row));
      break;
    case 'resetWorld44':
      title = 'Aloitetaanko alusta?';
      sub = 'Vain oma Kätkösi vaihtuu. Tätä ei voi perua.';
      row('Peruuta', 'Jatka nykyistä peliä', back, true);
      row('Alusta', 'Kartta, rakennukset, resurssit ja tehtävät');
      row('Joukot', 'Myös joukot ja koulutusjono nollautuvat');
      row('Säilyvät', 'Kaikki kortit, pakat, tilikulta ja kausi');
      if(chestDelay44(g,g.last))row('Uuden kartan arkut','Avautuvat: '+remaining(chestDelay44(g,g.last)));
      if(s.canSurrender44 && i===String(g.seed) && !b)
        row('Vahvista luovutus', 'Aloita uusi kylä nykyisellä sankariparilla',act('resetWorld44',i,'LUOVU',close));
      break;
    case 'people46':
      title='Kylän kansa';sub='Ensimmäinen värväysrakennus lukitsee valinnan kaudeksi.';
      for(const [key,val] of Object.entries(peoples))row(val,key===g.people?'Nykyinen kansa':'Vaihda kansaa ja värväyslinjoja',g.strategy46?.founded?null:act('people',key,null,back),key===g.people);
      break;
    case 'realm':
      title = 'Kätkö   /   Valtakunta';
      sub = 'Päivä ' + g.day + '   ·   ' + g.xp + ' kokemuspistettä';
      if(g.realm42){row('Pakkakammio','Avaa pakka tai lunasta linna-arkku',go('packs42'),true);row('Kausi ja ylläpito','Linnojen kulut ja eteneminen',go('season42'));row('Sankarit','Puolustaja ja retkijohtaja',go('heroes'));}
      if (g.realm40) row('Opas ja tehtävät', 'Ohjeet, resurssit ja palkinnot', go('guide40'));
      if(g.strategy46){
        row('Majatalo','Kaatuneet sankarit ja värväykset',go('revive51'));
        row('Kätkön lippu','Väri ja tunnus',go('flag51'));
        row('Lähiseudun karttahaut','Etsi tuttu paikka ja näytä reitti',go('places'));
      }
      if(g.recruit43 && s.canSurrender44 && !b && !g.lost)
        row('Luovuta ja aloita alusta','Uusi kylä · vahvistus vaaditaan',go('resetWorld44',String(g.seed)));
      if(g.strategy46)row(peoples[g.people],g.strategy46.founded?'Kansa valittu tälle kaudelle':'Valitse kansa ennen ensimmäistä värväysrakennusta',go('people46'));
      else for (const [key, val] of Object.entries(peoples).filter(([k]) => k !== 'ember' || g.realm40))
        row(
          val,
          key === g.people ? 'Nykyinen maisema' : 'Vaihda maisemaa',
          act('people', key, null, close),
          key === g.people,
        );
      if(!g.strategy46)row('Vuorokaudenaika', s.sun41.name+' · '+s.sun41.time,go('cycle41'));
      row('Tuotanto ja rakennukset', 'Erät, kuljetukset ja päivitykset', go('production'));
      row('Portin puolustus', `Torjunta ${d.power} / uhka ${d.threat}`, go('defense'));
      row('Kauppapaikka', stock('gold'), go('market'));
      row('Päiväkirja', 'Tuotanto ja tapahtumat', go('report'));
      row('Asetukset', 'Liike ja kartta', go('settings'));
      break;
    case 'build':
      title = 'Tontti ' + (p + 1);
      sub = 'Valitse rakennus esikatseluun';
      anchor = p;
      for (const k in plans)
        if (!(k in g.plots)) {
          const j = proposal(g, p, k);
          row(plans[k][0], j.reason || plans[k][2], go('confirm', k, p), !j.reason);
        }
      if (!rows.length) row('Kaikki rakennettu', 'Siirrä rakennus tälle tontille sen valikosta');
      break;
    case 'house': {
      anchor = p;
      title = plans[i][0] + (n ? '   ·   ' + (n > 5 ? 'V  ✦ Mestari' : 'T' + n) : '');
      sub = plans[i][2];
      if (a) {
        row('Rakenteilla  ·  T' + a.to, remaining(a.end - g.last));
        if (demo) row('Viimeistele työmaa', 'Demo · kelaa seuraavaan valmistumiseen', act('finishSite'), true);
      } else {
        if (n < 5) {
          const quote = proposal(g, p, i);
          row(
            'Päivitä  →  T' + (n + 1),
            goods(quote.cost),
            quote.reason ? null : act('upgrade', i, null, close),
            true,
          );
        } else row('Ylin taso', n > 5 ? 'Mestaritaso säilytetty' : 'Taso 5');
      }
      if (n && lines[i]) {
        const l = lines[i];
        if (lots(g, i)) row('Kerää erät', goods(g.bins[i].out), act('collect', i), true);
        row(
          g.on[i] ? 'Pysäytä' : 'Käynnistä',
          `${cycleTime(g,l[1])} · ${i === 'dock' ? 4 * n + ' / kuorma' : goods(l[3], n)} · ${lots(g, i)}/${capacity(g, i)}`,
          act('toggle', i),
        );
        if (!g.collectors[i] && n >= 2 && !a) row('Automaattikeruu', goods(collectorCost(g)), act('collector', i));
        if (i === 'forge') row('Valmista', 'Riimut taistelujoukoille', go('craft'));
        if (i === 'dock') row('Kuormamestari', 'Aseta sankari työhön', go('heroes'));
      }
      if (n && i === 'castle') {
        if(g.strategy46){
          row('Majatalo','Herätä kaatunut tai värvää sijainen',go('revive51'));
          row('Kätkön lippu','Valitse lipun väri ja tunnus',go('flag51'));
        }
        if (g.realm39) row('Muurit', `Taso ${g.walls}/3 · Linnoita portti`, go('walls'));
        row('Sankarit ja partiot', 'Työvuorot, metsästys ja varuskunta', go('heroes'));
        if(g.strategy46)row('Värvää','Viikon erät ja rakennusten tasot',go('train41'));else row('Kouluta joukkoja', `${g.drills.length} jonossa`, go('train41'));
      }
      if (n && i in g.towers) row('Puolustus', 'Merkkituli ja suojavara', go('defense'));
      if (n && !a) row('Siirrä', 'Siirrä tai vaihda paikkoja', go('move', i));
      break;
    }
    case 'move':
      title = 'Siirrä · ' + plans[i][0];
      sub = 'Voit myös vaihtaa rakennusten paikkoja';
      for (let j = 0; j < plotCount40(g); j++) {
        const other = byPlot(g, j);
        if (other === i || (other && (!g.realm40 || activeSite(g, other)))) continue;
        row(
          'Tontti ' + (j + 1),
          other ? 'Vaihda · ' + plans[other][0] : 'Siirrä tähän',
          act('relocate', i, j, close),
        );
      }
      break;
    case 'confirm': {
      const j = proposal(g, p, i),
        l = lines[i],
        miss = Object.entries(j.cost)
          .filter(([k, v]) => v > g.stock[k])
          .map(([k, v]) => `${v - g.stock[k]} ${items[k]}`);
      anchor = p;
      compact = true;
      title = plans[i][0] + `   ·   ${n ? 'T' + n + ' → ' : ''}T${j.level}`;
      sub = goods(j.cost) + '   /   ' + remaining(buildTime(i, j.level,g));
      const value = (t) =>
        i === 'dock'
          ? 4 * t + ' / laji'
          : l
            ? goods(l[3], t)
            : i === 'castle'
              ? 'Torjunta +' + t
              : 'Tornitaso ' + t;
      if (n)
        row(
          m.before ? 'Näytä päivitys' : 'Näytä nykyinen',
          `${value(n)} → ${value(j.level)}${l ? ' / ' + cycleTime(g,l[1]) : ''}`,
          () => (m.before = !m.before),
        );
      row(
        j.reason || (n ? 'Päivitä' : 'Rakenna'),
        miss.length ? 'Puuttuu ' + miss.join(' · ') : n ? plans[i][2] : value(1),
        j.reason ? null : act(j.cmd.k, i, j.cmd.b, close),
        true,
      );
      row('Peru', 'Ei veloitusta', close);
      break;
    }
    case 'production':
      title = 'Tuotanto';
      if(g.supply42)row('Huolto · '+efficiency42(g)+' %','Linnaväki, ruoka, hoito ja verot',go('supplyDesk42'),true);
      sub = `Kaivokset · Malmi +${g.rates.ore} · Sirpale +${g.rates.shards} / ${cycleTime(g,2)} · Voimakide +${g.rates.crystal || 0}/${g.strategy46?'h':'min'}`;
      for (const k in g.plots)
        row(
          plans[k][0],
          activeSite(g, k)
            ? remaining(activeSite(g, k).end - g.last)
            : `T${lvl(g, k)}  ${shipment(g, k)?.label || plans[k][2]} ${lots(g, k) ? ' · ' + lots(g, k) + ' erää' : ''}`,
          () => {
            close();
            if (s.map) s.swap();
            inspect(s, g.plots[k]);
          },
        );
      row('Raaka-ainevarat', 'Säilytä tuotannolta', go('reserve'));
      break;
    case 'reserve':
      title = 'Suojavarat';
      sub = 'Napauta vaihtaaksesi';
      for (const k in keepers)
        row(stock(k), 'Säilytä ' + g.keep[k], act('keep', k, cycle([0, 6, 12, 30], g.keep[k])));
      break;
    case 'engine49':
    case 'walls': {
      if(g.strategy46){({title,sub}=wallsView49(s,row,goods));break}
      const { level, next, job, reason } = wallPlan46(g);
      title = keepName45(g.level.castle)+'  ·  Muurit';
      sub = `Keskus T${lvl(g, 'castle')}   ·   Muuri ${level}/3   ·   Torjunta +${level * 2}`;
      if (job) {
        row(`${next.name}  ·  Rakenteilla`, remaining(job.end - g.last));
        if (demo) row('Viimeistele työmaa', 'Demo · kelaa seuraavaan valmistumiseen', act('finishSite'), true);
      } else if (next) {
        row(next.name + '  ·  ' + remaining(next.minutes * 60000), goods(next.cost));
        row(
          reason || (level ? 'Vahvista muuria' : 'Rakenna muuri'),
          `Torjunta +2 · Alkukilpi ${wallShield39(level)} → ${wallShield39(level + 1)} / ryhmä`,
          reason ? null : act('walls', level + 1, null, close),
          !reason,
        );
      }
      for (const [index, tier] of wallLevels39.entries())
        row(
          `${index + 1}  ·  ${tier.name}`,
          index < level ? 'Valmis' : `Linna T${index + 1}  ·  ${goods(g.strategy46?wallPlan46({...g,walls:index}).next.cost:tier.cost)}`,
        );
      break;
    }
    case 'defense':
      title = 'Portti · aalto ' + (g.wave + 1);
      sub = `${d.swarm ? 'Parvi' : 'Murtajat'}   ·   Torjunta ${d.power} / uhka ${d.threat}`;
      row(
        g.beacon ? 'Sammuta merkkituli' : 'Sytytä merkkituli',
        'Aallot ja puolustuspalkinnot',
        act('beacon'),
        g.beacon,
      );
      if(post)row('Linnojen kehitys ja suoja','Rajalinnat, päivitykset ja piirityssuoja',go('districts43'),true);
      row('Kidevara · ' + g.reserve, stock('crystal'), act('reserve', cycle([0, 2, 5], g.reserve)));
      if (g.realm39) row('Muurit', `Taso ${g.walls}/3`, go('walls'));
      row('Vartija', leaders[g.gate]?.name || 'Ei valittu', go('heroes'));
      break;
    case 'duties42':
    case 'heroes':
      title = 'Sankarit';
      sub = 'Komentaja, työt ja partiot';
      leaders.forEach((h, j) => h.id!=='vacant'&&
        row(g.strategy46?h.name+' '+heroTag47(g,j):h.name, duty42(s,j) + ' · ' + h.stats.role, go('hero', j), g.leader === j, h.art42??h.id),
      );
      if (g.trip)
        row(
          'Kutsu partio kotiin',
          `${leaders[g.trip.id].name} · ${g.trip.hp} HP · ${g.trip.wins} voittoa`,
          act('recall'),
        );
      break;
    case 'hero': {
      const h = leaders[i];if(!h||h.id==='vacant')return s.back();
      const r=role(g,i);
      hero = true;
      card = i;
      title = 'Hero · ' + h.name + (g.strategy46?' '+heroTag47(g,i):'') + ' · ' + r;
      sub = `Hyökkäys ${h.stats.attack} · Kilpi ${h.stats.shield} · ${h.stats.vitality} HP`;
      if(equipped49(g,i))row('Katapultti','Murtaa muurin ja heikentää alkukilpeä piirityksessä.',null,false,'engine49');
      const bonus = findProfile(g, i);
      row(
        'Nopeus ' + h.stats.speed + '  ·  ' + budget(g, i) + ' LP / päivä',
        `Saalis ×${bonus.amount.toFixed(2)} · Voimakide ${(bonus.rare * 100).toFixed(1)} %`,
      );
      if(g.realm42){
        const seat=s.seats42.find(q=>q.guard===i||q.scout===i);
        if(seat){const duty=seat.guard===i?'guard':'scout';
          row('Vaihda sankarikortti',duty42(s,i),go('assign42',duty,seat.id),true);
          row('Korttipaja','Valmistus ja sankarin kehitys',go('workshop43',duty,seat.id));
        }else row('Linnan tehtävä',duty42(s,i),go('heroes'));
      }
      if ((!g.realm42&&r === 'Vapaa') || r === 'Kartalla')
        row(
          'Valitse komentajaksi',
          h.moves.map((a) => a.name).join(' · '),
          act(r === 'Vapaa' ? 'leader' : 'hero', i, null, close),
          true,
        );
      if (!g.realm42&&r === 'Kartalla') row('Vapauta töihin', 'Palaa varuskuntaan', act('standdown', i));
      for (const k of ['gate', 'mine'])
        if ((!g.realm42||k!=='gate') && (r === 'Vapaa' || g[k] === i) && !(s.seats42||[]).some(t=>t.guard===i))
          row(
            g[k] === i ? 'Vapauta' : k === 'gate' ? 'Vartioi porttia' : 'Kuormapihalle',
            perks[h.id][k],
            act('duty', i, k),
          );
      if (r === 'Vapaa' && !g.trip && !s.seats42?.some(t=>t.guard===i))
        hunts.forEach((o, j) =>
          row(o.name + ' · partio', `1 eväs · vaara ${o.danger} · ${goods(o.prize)}`, act('expedition', i, j)),
        );
      if (g.trip?.id === i) row('Kutsu takaisin', `${g.trip.hp} HP · ${g.trip.bag} juomaa`, act('recall'));
      row(
        'Juo kun HP alle ' + g.threshold + ' %',
        'Automaattinen hoito partiolla',
        act('threshold', cycle([25, 35, 55], g.threshold)),
      );
      break;
    }
    case 'vaultHero43': {
      const id=leaders.findIndex(h=>h?.instance===i);
      title=id<0?`${p||'Kortti'} ei ole vapaa`:leaders[id].name+' · Valitse tehtävä';
      sub=id<0?'Tarkista bossiraidi, jono, kaksintaistelu, partio ja kortin kunto.':'Valitse paikka ja vahvista vaihto. Valittu sankari ei voi osallistua raidiin.';
      if(id>=0)for(const castle of s.seats42)for(const job of ['guard','scout']){
        row((job==='guard'?'Linna':'Retki')+' · '+castle.name,`Nyt: ${leaders[castle[job]]?.name||'vapaa'} → ${leaders[id].name}`,()=>{
          s.open('candidate43',job,castle.id);s.m.identity=i;
        });
      }
      row('Takaisin Varastoon','Ei muutoksia',()=>s.route43('inventory'));
      break;
    }
    case 'train41': {
      title='Värväys';sub='Valitse joukko koulutukseen';
      const available=cards.map((c,id)=>({c,id,slots:free(g,id)})).filter(a=>a.slots>0);
      if(!available.length)row('Ei vapaita kortteja','Hanki kortteja tai avaa pakka',go('cards'));
      for(const {c,id,slots} of available)row(c.name,`${slots} vapaana · ${remaining(duration(id))} / yksikkö`,openCard(id),false,id);
      row('Kasarmi','Kaikki joukot ja koulutusjono',go('cards'));
      break;
    }
    case 'routes52': {
      title='Kätkö';sub=s.map?'Retkikartta':'Kaupunki';
      for(const q of directions52(s))if(!q.active)row(q.name,'',q.run);
      break;
    }
    case 'cycle41': {
      if(g.strategy46){
        title='Maailman kello';sub=lightInfo52(s.sun41);
        row('Valon kierto','Aamu, päivä, ilta ja yö kestävät yhteensä 12 minuuttia.');
        row('Päivän matkat','Liikepisteet palautuvat erikseen 24 tunnin välein.',go('day47'));
        break;
      }
      title='Vuorokaudenaika';sub='Valaistus ei kuluta vuoroja eikä siirrä peliaikaa.';
      const options=[['Automaattinen','Täysi kierros 12 minuutissa','auto'],['Aamu','06:00',6],['Päivä','12:00',12],['Ilta','18:00',18],['Yö','00:00',0]];
      for(const [name,desc,value] of options)row(name,desc,()=>{changeClock41(s.clock41,value,performance.now());s.close()},(s.clock41.at??'auto')===value);
      break;
    }
    case 'cards':
      title = 'Kasarmi · sotajoukko';
      sub = post?`Linna ${post.army.filter(i=>post.troops42[i]>0).length}/7  ·  Retki ${g.army.filter(i=>g.troops42[i]>0).length}/7`:`${g.army.length}/7 ryhmää  ·  ${g.packs+(g.soldierPacks||0)} pakkaa`;
      if(post&&!b&&!g.lost)row('Lähtöpaikat','Järjestä ryhmät taisteluareenalle',go('position45',0),true);
      if(post&&!b)row('Avaa reservi','Sijoita koulutetut ryhmät linnaan tai retkelle',openReserve);
      if(g.realm42){row('Värvää',g.strategy46?'Seitsemän linjaa · uusi erä joka viikko':'Lisäkortit määräävät joukkojen koon',go('train41'),true);row('Pakkakammio',`Beast × ${g.packs} · Soldier × ${g.soldierPacks}`,go('packs42'),true)}
      else if (g.packs) row('Avaa pakka', 'Kolme korttia', act('open'), true);
      if (g.drills.length)
        row(
          'Koulutus · ' + remaining(g.drills[0].next - g.last),
          demo ? 'Viimeistele seuraava · demo' : cards[g.drills[0].type].name,
          demo ? act('finishDrill') : null,
        );
      if(g.strategy46)row('Pirstalepöytä','Kehitä korttien tähtiä lisäkappaleilla',go('album46'));
      if(g.strategy46)row('Vahvistukset','Ryhmien riimut, aloituskortti ja linnan suoja',go('craft'));
      else {
        row('Valat ja voimat', tactics[g.oath]?.name || 'Ei valaa', go('oath'));
        row('Kidepaja', 'Joukkojen riimut', go('craft'));
      }
      row('Olentogalleria', 'Tarkastele 3D-malleja', () => s.gallery(1));
      [...cards.keys()]
        .sort((a, b) => Number(cards[b].kind === 'Soldier') - Number(cards[a].kind === 'Soldier'))
        .forEach((j) => {
          const o = cards[j];
          if (g.bag[j])
            row(
              o.kind + ' · ' + o.name,
              g.strategy46?`${'★'.repeat(stars46(g,j))} · ${g.ready[j]} joukossa · ${o.skill}`:`${trained(g,j)} koulutettu · ${free(g,j)} vapaana · ${o.skill}`,
              openCard(j),
              g.army.includes(j),
              j,
            );
        });
      break;
    case 'picks':
      title = 'Uudet kortit';
      sub = 'Kouluta uudet paikat Usvalinnassa';
      i.forEach((j) => row(cards[j].name, cards[j].tier, openCard(j), true, j));
      break;
    case 'card': {
      const o = cards[i];
      card = i;
      title = o.kind + ' · ' + o.name;
      sub = `${o.tier} · ${o.atk} hyökkäys · ${o.hp} HP · ${o.skill}`;
      const rosterHint = !g.army.includes(i)
        ? !size(g, i)
          ? 'Kouluta ensin'
          : g.army.length >= 7
            ? 'Siirrä ensin yksi ryhmä reserviin'
            : ''
        : g.army.length === 1
          ? 'Viimeinen ryhmä'
          : '';
      if(post)row('Joukkojen sijoittelu',`Linna ${post.troops42[i]||0}  ·  Retki ${g.troops42[i]||0}  ·  Reservi ${reserve42(g,i)}`,b?null:openReserve,true);
      else row(
        g.army.includes(i) ? 'Siirrä reserviin' : 'Lisää joukkoon',
        rosterHint || `${size(g, i)} kentällä enintään · ${g.bag[i]} korttia`,
        rosterHint ? null : act('army', i),
        g.army.includes(i),
      );
      if(g.strategy46)row('Värvää ja kehitä',`Omistat ${g.bag[i]} korttia · ${'★'.repeat(stars46(g,i))}`,go('train41',i));
      else if(g.realm42)row(`Kokoelma ${g.bag[i]} · koulutettavissa ${free(g,i)}`,!g.bag[i]?'Ei löydetty · etsi pakasta':g.bag[i]===1?'Löydä toinen kortti, niin voit värvätä.':'Kortit säilyvät. Värvää kaatuneet uudelleen.',go('packs42'));
      if (!g.strategy46 && free(g, i))
        row('Kouluta yksi', remaining(duration(i)) + ' · jonossa ' + waiting(g, i), act('recruit', i, 1));
      if (!g.strategy46 && free(g, i) > 1)
        row(
          'Kouluta kaikki · ' + free(g, i),
          remaining(duration(i) * free(g, i)) + ' · yksi kerrallaan',
          act('recruit', i, free(g, i)),
        );
      if(s.account43)row('Bossiraidi · Varasto','Valitse Joukot ja lähetä yksi vapaa kortti',()=>s.route43('inventory'));
      row(o.kind==='Soldier'?'Tarkastele sotilasta':'Tarkastele olentoa', o.brief, () => s.gallery(i));
      if(g.strategy46&&g.army.includes(i))row('Ryhmän riimu',runes[g.runes[i]]?.name||'Ei kiinnitettyä riimua',go('craft'));
      else for (const k of g.owned)
        if (runes[k] && g.army.includes(i))
          row(
            (g.runes[i] === k ? 'Irrota ' : 'Kiinnitä ') + runes[k].name,
            runes[k].text,
            act('rune', i, g.runes[i] === k ? null : k),
          );
      break;
    }
    case 'rune52':case 'ward52':case 'craft':
      if(g.strategy46){({title,sub}=boostMenu52(s,row));break}
      title='Kidepaja · joukkojen riimut';sub='Sankarikortit kehitetään Korttipajassa.';
      for(const k of ['guard','swift','ember'])row(recipes[k][0],g.owned.includes(k)?'Valmis · aseta joukolle kasarmissa':goods(recipes[k][1]),g.owned.includes(k)?go('cards'):act('craft',k));
      row('Linnojen kehitys ja suoja','Käytä harkkoja, voimakiteitä ja sinettejä',go('districts43'));break;
    case 'districts43':{
      title='Linnojen kehitys ja suoja';sub='Rajalinnan hinta kasvaa sijaluvun mukaan.';
      for(const seat of s.seats42){const q=quote43(g,seat.id);if(!q)continue;
        row(`${q.name} · T${q.level}/5`,(q.post.work43?'Työmaa '+remaining(q.post.work43.end-g.last):q.id===g.home?'Päälinna':'Materiaalit ×'+q.multiplier)+(q.post.ward43?' · Suoja valmis':''),go('district43',q.id));}
      if(s.seats42.length===1)row('Valtaa ensin rajalinna','Rajalinnaa kehitetään erikseen. Ensimmäisen hinta on 2×.',go('places'));break;
    }
    case 'district43':{
      const q=quote43(g,i);if(!q)return back();title=`${q.name} · T${q.level}/5`;sub=q.id===g.home?'Päälinna':'Rajalinna · materiaalit ×'+q.multiplier;
      if(q.id===g.home)row('Avaa päälinna','Päivitys ja rakennusaika',go('house','castle',g.plots.castle));
      else if(q.post.work43)row('Linnoitus · T'+q.post.work43.to,remaining(q.post.work43.end-g.last));
      else if(q.level<5){
        row('Linnoita tasolle '+q.to+' · '+q.hours+' h',goods(q.cost),q.why?null:act('fort43',i,q.to),!q.why);
        row(q.why||'Perustukset ja muuri','Valmistuttuaan +'+q.to+' kilpeä puolustaville ryhmille.');
      }else row('Ylin taso','Linnaa voi yhä suojata yhden taistelun kilvellä.');
      if(g.strategy46)row('Linnan suoja',q.post.ward43?'Voimassa seuraavaan piiritykseen':`+${wardPower43} kilpeä jokaiselle ryhmälle yhteen puolustukseen`,go('ward52'),false,'sigil52-ward');
      else row('Linnan suojavala',goods(recipes.ward43[1]),q.ward?null:act('ward43',i),!q.ward);
      if(!g.strategy46)row(q.ward||'Kertakäyttöinen suoja',`+${wardPower43} kilpeä ryhmille seuraavassa linnan puolustuksessa.`);
      row('Sankarit','Katso puolustaja ja retkijohtaja',go('heroes',i));break;
    }
    case 'oath':
      if(g.strategy46&&!b){
        title='Aloituskortti';sub='Valitse yksi vaikutus taistelun alkuun. Samaa korttia ei voi enää käyttää sillä taistelukerralla.';
        row('Säästä kaikki kortit',g.oath==null?'Valittu · käytä voimia sankarin vuorolla':'Poista nykyinen valinta',g.oath==null?null:act('oath',null),g.oath==null);
        tactics.forEach((v,j)=>row(v.name,`Alussa: ${v.oath}. Jos säästät: ${v.play}.`,act('oath',g.oath===j?null:j),g.oath===j,v.art));
        break;
      }
      title = b ? 'Voimakortit' : 'Aloitusvala';
      sub = b ? 'Yksi voima / kierros' : 'Vala kuluttaa kortin taistelun alussa';
      tactics.forEach((o, j) => {
        if (!b || b.hand.includes(j))
          row(
            o.name,
            b ? o.play : o.oath,
            b ? act('power', j, null, close) : act('oath', g.oath === j ? null : j),
            !b && g.oath === j,
            o.art,
          );
      });
      break;
    case 'mirella42':case 'mirellaQuest42':case 'auction42':case 'sellHero42':case 'confirmTrade42':
      ({title,sub}=bazaar42(s,row));break;
    case 'market':
      title = 'Kauppapaikka';
      sub = stock('gold');
      if(g.realm42){
        row('Pakkakammio','Avaa Beast ja Soldier',go('packs42'),true);
        if(s.account43){
          row('Mirellan kauppa','Päivän pakka · 1 tilikulta',()=>s.route43('shop'),true);
          row('Huutokauppa','Avaa Pirstaleen markkinat',()=>s.route43('market'));
        }else if(g.heroIds42){
          row('Mirellan kauppa','Päivän pakka ja tehtävä · testikulta',act('market42',null,null,go('mirella42')),true);
          row('Huutokauppa','Myy ja huuda vapaita sankarikortteja',act('market42',null,null,go('auction42')));
        }else if(hub42){
          row('Mirellan kauppa','Avaa Pirstaleen oma kauppa',()=>{window.parent.location.hash='shop'});
          row('Huutokauppa','Avaa Pirstaleen huutokauppa',()=>{window.parent.location.hash='market'});
        }else row('Pirstale · Mirella ja huutokauppa','Avaa pääpelin kautta. Koekupari ei ole tilikultaa.');
      }
      for (const k in prices) row(stock(k), `Osta ${prices[k]} · myy ${Math.floor(prices[k] / 2)}`, go('item', k));
      if (hosted)
        for (const o of s.market)
          row(
            items[o.item] + ' · ' + o.cost,
            o.mine ? 'Peru ilmoitus' : 'Osta pelaajalta',
            act(o.mine ? 'cancel' : 'take', o.id),
          );
      break;
    case 'item':
      title = stock(i);
      sub = stock('gold');
      row('Osta', prices[i] + ' kuparia', act('buy', i));
      row('Myy', Math.floor(prices[i] / 2) + ' kuparia', act('sell', i));
      if (hosted) {
        row('Pyynti · ' + s.price, '+1 kupari (2–200)', () => (s.price = s.price === 200 ? 2 : s.price + 1));
        row('Listaa pelaajille', s.price + ' kuparia', act('list', i, s.price, back));
      }
      break;
    case 'report':
      title = 'Päiväkirja';
      if (g.realm40) row('Resurssiopas', 'Mistä saan ja mihin käytän?', go('goods40'));
      sub = `+${g.report.xp} XP · ${g.report.defended} torjuntaa · ${g.report.expeditions} partiota`;
      row(
        'Kuittaa yhteenveto',
        g.report.capped ? 'Offline-raja täynnä' : 'Tuotto kirjattu',
        act('report', null, null, close),
      );
      for (const [k, v] of Object.entries(g.stock))
        row(`${items[k]}  ×${v}`, `Tuotettu ${g.report.made[k] || 0} · kulunut ${g.report.used[k] || 0}`);
      for (const l of [...(g.news || []), ...s.log]) row(l, '');
      break;
    case 'flag51':
      ({title,sub}=flagMenu51(s,row));break;
    case 'revive51':
      ({title,sub}=revivalMenu51(s,row));break;
    case 'day47': case 'recall47':
      ({title,sub}=dayMenu47(s,row));break;
    case 'places': {
      title = 'Lähiseutu';
      sub = 'Tunnetut kohteet';
      const [x, y] = coords(g.at);
      for (const o of around(x, y, 18, 18, g.seed)
        .filter((o) => known(g, o.x, o.y))
        .sort((a, b) => Math.hypot(x - a.x, y - a.y) - Math.hypot(x - b.x, y - b.y)))
        row(
          o.name,
          `${g.owners?.[o.id] === 'player' ? 'Oma' : o.id}  ·  ${siteLabel39(g, o) || 'Näytä reitti'}`,
          () => {
            close();
            if (!s.map) s.swap();
            s.select(o.id);
          },
        );
      if(g.strategy46)row('Päivän matkat', 'Vaihda retkisankaria tai kutsu kotiin', go('day47'));
      else row('Palaa kotiin', 'Siirrä komentaja Usvalinnaan', act('recallmap', null, null, close));
      break;
    }
    case 'settings':
      title = 'Näkymä';
      sub = 'Kätkön omat asetukset';
      row(g.strategy46?'Maailman kello':'Vuorokaudenaika',s.sun41.name+' · '+s.sun41.time,go('cycle41'));
      if(g.strategy46){
        row('Peliäänet',soundOn59()?'Päällä':'Pois',toggle59);
        row('Tehtäväopastus',s.hintsOff59?'Pois':'Päällä',()=>{s.hintsOff59=!s.hintsOff59});
      }
      row('Vähennä liikettä', s.reduce ? 'Kyllä' : 'Ei', () => (s.reduce = !s.reduce));
      if (s.map) {
        const o = s.cv.options;
        for (const [k, label, ls] of [

          ['wind', 'Tuuli', [0, 0.5, 1, 1.8]],
          ['grid', 'Ruudukko', [false, true]],
        ])
          row(label, String(o[k]), () => (o[k] = cycle(ls, o[k])));
        row('Keskitä sankari', 'Palauta kamera', () => {
          s.center();
          close();
        });
      }
      break;
    case 'retreat':
      title = 'Vetäytyminen';
      sub =
        b?.defense && b.defense.hero == null
          ? 'Menetät alueen. Viimeisen linnan menetys päättää pelin.'
          : 'Kaatuneet on koulutettava uudelleen';
      row('Vetäydy', 'Lopeta taistelu', act('retreat', null, null, close));
      break;
  }
  if (anchor != null && !s.map) return estate(s, u, rows);
  return list43(s, u, { title, sub, rows, hero, card, anchor, compact, close });
}
import { list43 } from './menu43.mjs';
