import { townArt } from './city36art.mjs';
import { image } from './ink35.mjs';
import { reserve42 } from './roster42.mjs';
import { plans, prefer40, built, activeSite } from './plant.mjs';
import { bevel } from './ornament36.mjs';
import { cards } from './combat.mjs';
import { SPEAR43 } from './recruit43.mjs';
import { weekly46 } from './weekly46.mjs';
import { chaptersFor } from './chronicle40.mjs';

// A server snapshot owns progress. The guide never stores a step number or
// replays a command; reopening the book follows its live claim cursor.
function current(g) {
  return g?.strategy46 && g.chronicle && chaptersFor(g)[g.chronicle.next];
}
export function questMark59(s) {
  const q = current(s.g);
  return q ? s.g.chronicle.done[q.id] ? 'ready' : 'active' : '';
}
export function openQuest59(s) {
  s.exchange40 = null;
  if (s.m?.tab === 'guide40') s.m.key = null;
  else s.open('guide40');
}

function recruitment(s, find, needPair) {
  const { g, m } = s;
  if (!m || m.tab === 'cards' || (m.tab === 'house' && m.key === 'castle'))
    return find('Värvää');
  if (m.tab === 'people46') {
    // Choosing the default people is valid too. Don't nominate one for the player.
    s.nation59 = g.strategy46.started;
    return;
  }
  if (m.tab !== 'train41') return;
  if (m.key == null && !g.strategy46.founded && s.nation59 !== g.strategy46.started) {
    const choose = find('Valitse kansa');
    if (choose) return choose;
  }
  const line = weekly46(g).lines.find(v => v.ids.includes(SPEAR43));
  if (!line || (!line.level && line.build.end)) return;
  if (m.key == null) return find('Avaa · ' + cards[line.id].name);
  if (!line.ids.includes(m.key)) return;
  if (!line.level) return find(`Rakenna ${line.name} T1`);
  if (line.id !== SPEAR43) return find(m.key === SPEAR43 ? 'Vaihda värvättäväksi' : cards[SPEAR43].name);
  if (m.key !== SPEAR43) return find(cards[SPEAR43].name);
  const hire = find(`Värvää × ${m.qty}`);
  return hire && needPair && m.qty < 2 ? find('+') ?? hire : hire;
}

function deploy(s, id, find) {
  const { g, m, exchange40: source } = s;
  const post = g.posts42.find(p => p.scout === g.leader);
  if (!post || s.deck43?.away47) return;
  const hasReserve = g.ready.some((n,i) => n && reserve42(g,i) > 0);
  const to = post.army.length && !g.army.length ? 'Retki' : 'Linna';
  const other = to === 'Linna' ? g : post;
  const split = id === 'rows' && other.army.some(i => other.army.length > 1 || other.troops42[i] > 1);
  if (!hasReserve && !split) return recruitment(s,find,false);
  if (m) return m.tab === 'cards' || m.tab === 'train41' ? find('Avaa reservi') ?? find('Sulje kirja') : undefined;
  if (source) {
    if (source.from === (to === 'Retki' ? 1 : 0)) return;
    return find(`${to} · Vapaa paikka 4`) ?? find(new RegExp(`^${to} · Vapaa paikka `));
  }
  if (hasReserve) return s.reserveOpen43 ? find(/^Reservi · .+ · [1-9]/) : find('Reservi');
  return find(to === 'Retki' ? /^Linna · .+ · [1-9]/ : /^Retki · .+ · [1-9]/);
}

function construction(s, id, find) {
  const { g, m } = s;
  const key = id === 'smelt' && !built(g,'dock') ? 'dock' : id;
  if (activeSite(g,key)) return;
  if (key === 'castle') {
    if (!m) return find('Kylä') ?? find('Kyläkeskus');
    if (m.key === key && ['house','confirm'].includes(m.tab)) return find(/^Päivitä( +→ +T2)?$/);
    return;
  }
  if (key in g.plots) return;
  if (m?.tab === 'build') return find(plans[key][0]) ?? find('‹ Edellinen');
  if (m?.tab === 'confirm' && m.key === key) return find('Rakenna');
  // Portrait crops and player-positioned panels can hide a preferred plot.
  if (!m) return find(`Tontti ${prefer40[key]+1}`) ?? find(/^Tontti [0-9]+$/) ?? find('Rakenna');
}

function target(s, id, ready, find) {
  const { m } = s;
  if (m?.tab === 'guide40') return s.areas.find(a => a.quest59 === id);
  if (ready) {
    if (m?.tab === 'train41' && id === 'recruit') return find('Sulje kirja');
    if (m?.tab === 'house' && m.key === id) return find('×');
    if (!m) return find('Tehtäväopas') ?? find('Tehtävät') ?? (s.reserveOpen43 && find('Sulje reservi'));
    return;
  }
  switch (id) {
    case 'recruit': return recruitment(s,find,true);
    case 'reserve': case 'rows': return deploy(s,id,find);
    case 'ride': if (!m) return find('Retkikartta'); break;
    case 'pack': if (!m) return find('Tehtäväopas') ?? find('Tehtävät'); break;
    case 'castle': case 'dock': case 'smelt': return construction(s,id,find);
    case 'freight':
      if (!m) return find(/^↓ /);
      if (m.tab === 'house') return find('Kerää erät') ?? (m.key === 'smelt' && find('Käynnistä'));
  }
}

function caption(s, id, ready, title, compact) {
  if (ready) return compact ? 'Lunasta palkinto' : 'Tehtävä valmis · Lunasta palkinto';
  if (title === 'Värvää') return compact ? 'Avaa Värvää' : 'Avaa Värvää → Kasarmi';
  if (title === 'Reservi') return 'Avaa reservi';
  if (/^Reservi · /.test(title)) return compact ? 'Valitse kortti' : 'Valitse kortti ja sitten vapaa paikka';
  if (/^(Linna|Retki) · /.test(title)) return s.exchange40 ? 'Valitse ' + title.split(' ')[0] + '-rivin paikka' : 'Jaa joukko toiselle riville';
  if (id === 'ride') return compact ? 'Avaa retkikartta' : 'Avaa retkikartta ja ratsasta';
  if (id === 'pack') return compact ? 'Etsi arkku' : 'Etsi arkku tehtäväkirjan avulla';
  if (id === 'castle') return 'Päivitä kyläkeskus tasolle T2';
  if (id === 'freight') return 'Kerää valmis erä';
  if (id === 'dock' || id === 'smelt') {
    const name = plans[built(s.g,'dock') ? id : 'dock'][0];
    if (!title.startsWith('Tontti ')) return `Rakenna ${name}`;
    return compact ? `+ → ${name}` : `Valitse + ja rakenna ${name}`;
  }
}

// Keep the note clear of moved actions. The text is paint only and even its
// close target is omitted when the town has no safe gap (e.g. short phones).
function space(s, {W,H}, a) {
  for (const [w,h] of [[Math.min(344,W-16),42],[180,34]]) {
    const xs = [Math.min(W-w-8,Math.max(8,a.x+(a.w-w)/2)), (W-w)/2, 8, W-w-8];
    for (const y of [a.y-h-15,a.y+a.h+15,6,50,94,H-h-10]) {
      if (y < 5 || y+h > H-5) continue;
      for (const x of xs) {
        if (!s.areas.some(b => !(b.w >= W && b.h >= H) && x < b.x+b.w+3 && x+w > b.x-3 &&
          y < b.y+b.h+3 && y+h > b.y-3)) return {x,y,w,h};
      }
    }
  }
}

function note(s, u, a, id, ready) {
  const box = space(s,u,a);
  if (!box) return;
  const {c,txt,rect,hit} = u, {x,y,w,h} = box, compact = w < 260;
  const text = caption(s,id,ready,a.title,compact);
  if (!text) return;
  const color = ready ? '#abffca' : '#ffebad';
  c.save();
  rect(x,y,w,h,'#211315f7');
  bevel(c,x,y,w,h,true);
  // Use the culture's actual T1 sprite, never a stand-in on the empty plot.
  let inset = 0;
  if (!ready && !compact && (id === 'dock' || id === 'smelt')) {
    const race = s.g.people, key = built(s.g,'dock') ? id : 'dock';
    const sheet = image(race === 'ember' ? 'town40Forge' : 'city36'+race);
    if (sheet) {
      const [l,t,sw,sh] = townArt[race][key][0], scale = (h-6)/Math.max(sw,sh);
      c.drawImage(sheet,l,t,sw,sh,x+6,y+(h-sh*scale)/2,sw*scale,sh*scale);
      inset = h;
    }
  } else if (!ready && !compact && a.title === 'Värvää') {
    u.sprite(SPEAR43,x+5,y+4,h-8,h-8,true);
    inset = h;
  }
  txt(text,x+(w-h+inset)/2,y+h/2,compact?14:16,color,'center',w-h-inset-16,true);
  rect(x+w-h,y+6,1,h-12,'#ba854d');
  txt('×',x+w-h/2,y+h/2,23,'#fff6dd','center',h-6,true);
  hit(x+w-h,y,h,h,'Piilota opastus',()=>{s.hintsOff59=true;s.focus=-1});
  c.restore();
}

// Draw around the live rectangle, in CSS pixels after panel53 translations.
// The unshaded window is a hole in the fill, never a cloned button or hit.
function spotlight(s, {c,W,H,shades67}, a, ready) {
  const pulse = s.reduce ? .5 : .5 + .5*Math.sin(performance.now()*.0038);
  const {x,y,w,h} = a;
  c.save();
  c.beginPath();
  c.rect(0,0,W,H);
  c.roundRect(x-2,y-2,w+4,h+4,5);
  if(!s.m && c.createLinearGradient){
    const dim=c.createLinearGradient(0,0,0,Math.min(96,H*.18));
    dim.addColorStop(0,'#09061500');dim.addColorStop(1,'#09061569');c.fillStyle=dim;
  }else {
    c.fillStyle=s.m?.tab==='guide40'?'#09061529':'#09061550';
    if(s.m)shades67?.push(c.fillStyle);
  }
  c.fill('evenodd');
  c.beginPath();
  c.roundRect(x-2,y-2,w+4,h+4,5);
  c.lineWidth = 2 + pulse;
  c.strokeStyle = ready ? '#abffca' : '#ffebad';
  c.shadowColor = ready ? '#61ff96' : '#ffb431';
  c.shadowBlur = 5 + 9*pulse;
  c.stroke();
  c.globalAlpha = .68 - .5*pulse;
  const d = 4 + 5*pulse;
  c.beginPath();
  c.roundRect(x-d,y-d,w+2*d,h+2*d,d+3);
  c.lineWidth = 1.5;
  c.stroke();
  c.restore();
}

export function guide59(s,u) {
  const q = current(s.g);
  if (!q || s.map || s.g.battle || s.g.lost || s.model || s.dev || s.layout53?.editing ||
      s.drag40 || s.amount59 || s.sideOpen || s.hintsOff59 || s.g.pending?.length) return;
  const find = title => s.areas.findLast(a => {
    if (!(typeof title === 'string' ? a.title === title : title.test(a.title))) return false;
    const x = a.x+a.w/2, y = a.y+a.h/2;
    if (x < 0 || y < 0 || x >= u.W || y >= u.H || (a.w >= u.W && a.h >= u.H)) return false;
    return a === s.areas.findLast(b => x >= b.x && y >= b.y && x < b.x+b.w && y < b.y+b.h && (!b.contains || b.contains(x,y)));
  });
  const ready = !!s.g.chronicle.done[q.id];
  const a = target(s,q.id,ready,find);
  if (!a) return;
  spotlight(s,u,a,ready);
  if (!s.m) note(s,u,a,q.id,ready);
  return a;
}
