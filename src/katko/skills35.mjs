// RustLab ClassicFX adaptations: see fx37-NOTICE.txt. IDs, not localized labels,
// determine both travel and contact. Separate rows for defense and consumables.
import heroData42 from './heroes42.json' with {type:'json'};
import {soldierRows42} from './soldier42.mjs';
import { renderCast, warm37 } from './fx37.mjs';
export { warm37 };
const rows = [
// owner              label                  launch      contact      primary accent   multiplicity
 ['unit:0',           'Raatelu',             'rake',     'slash',     'ff4623','ffca74',3],
 ['unit:1',           'Huurrepyörre',        'gust',     'vortex',    '397eff','acffff',3],
 ['unit:2',           'Kivikylki',           'ram',      'slam',      'da7139','ffd482',8],
 ['unit:3',           'Kastevalo',           'star',     'astral',    '49d0c8','fff0a6',2],
 ['unit:4',           'Sirpaleisku',         'shard',    'shatter',   '4da7ef','e3fff9',5],
 ['unit:5',           'Auringonpalo',        'flare',    'sun',       'ff7c15','fff598',8],
 ['unit:6',           'Häntäloitsu',         'tails',    'astral',    '9647ed','ffacff',3],
 ['unit:7',           'Metsäkilpi',          'ram',      'briar',     '46ab53','d7ff70',5],
 ['unit:8',           'Syövytys',            'venom',    'acid',      '65b821','e0ff32',12],
 ['unit:9',           'Syöksy',              'dash',     'storm',     '3669e0','ddfaff',2],
 ['unit:10',          'Jäämurska',           'ram',      'ice',       '1f85fc','b0faff',7],
 ['unit:11',          'Lämmin tuuli',        'fire',     'flame',     'ff4322','ffe267',5],
 ['unit:12',          'Sirppiloikka',        'dash',     'crescent',  'e25824','ffe09a',1],
 ['unit:13',          'Neulasade',           'needles',  'pierce',    'cd9742','fff0ac',7],
 ['unit:14',          'Kilpimuuri',          'ram',      'bulwark',   '539abb','ffffc8',6],
 ['unit:15',          'Ukkossyöksy',         'bolt',     'thunder',   '6447ff','82ffff',4],
 ['unit:16',          'Kastehelmi',          'dew',      'ripple',    '259bec','82fff9',3],
 ['unit:17',          'Punapihdit',          'rake',     'pincer',    'c9113b','ff8050',2],
 ['unit:18',          'Jokikeihäs',          'lance',    'geyser',    '18baaa','aefff4',2],
 ['unit:19',          'Varjoaskel',          'shade',    'crescent',  '7636d3','ef8fff',2],
 ['unit:20',          'Kivikehä',            'ram',      'cairn',     '86a13f','ffea82',7],
 ['unit:21',          'Unipöly',             'dust',     'sleep',     '964ac9','ffb0f6',5],
 ['unit:22',          'Routamurto',          'dash',     'frost',     '279fcf','c4ffff',9],
 ['unit:23',          'Mustan auringon henkäys','breath','eclipse',   '7230cd','ff4684',6],
 ...soldierRows42.slice(0,3),
 ['leader:rauta:0',   'Kilvenheitto',        'disc',     'bulwark',   'e97a21','fff6ac',4],
 ['leader:rauta:1',   'Muurinmurtaja',       'hammer',   'slam',      'f55023','ffec94',13],
 ['leader:rauta:2',   'Linnan turva',        'disc',     'sanctum',   'f29538','fff6ae',7],
 ['leader:rauta:3',   'Kilven kolahdus',     'disc',     'fracture',  'c86622','ffcf60',5],
 ['leader:sara:0',    'Tarkka laukaus',      'arrow',    'pierce',    '35d17e','dcffe5',1],
 ['leader:sara:1',    'Nuolisade',           'rain',     'pierce',    '27b4f8','bbffff',9],
 ['leader:sara:2',    'Rajavartijan side',   'mend',     'grove',     '46c967','e8ff87',15],
 ['leader:sara:3',    'Sokaiseva nuoli',     'arrow',    'sun',       'ffbb39','fffddc',12],
 ['leader:sumu:0',    'Savulintu',           'wings',    'mist',      '7636cd','f9a2ff',2],
 ['leader:sumu:1',    'Kaksoisvarjo',        'twins',    'pincer',    'bb34ae','ff88ac',2],
 ['leader:sumu:2',    'Usvahoito',           'mist',     'spring',    '438ad5','96ffe8',2],
 ['leader:sumu:3',    'Varjokirous',         'shade',    'curse',     '5d26cd','ff54ad',3],
 ['power:0',          'Graniittivala',       'ground',   'cairn',     'bc8c5f','ffe7a4',6],
 ['power:1',          'Pihkan kutsu',        'ground',   'grove',     '72b037','ffe478',12],
 ['power:2',          'Hiillos',             'ground',   'ember',     'ff4421','ffb534',3],
 ['brace',            'Puolusta',            'ground',   'bulwark',   '55b2cd','ddfff6',3],
 ['potion',           'Hoitojuoma',          'ground',   'spring',    '24d99a','c8ffbb',3],
 ...soldierRows42.slice(3),
];
const rgb = h => [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255);
export const book = Object.fromEntries(rows.map(([key,name,flight,pattern,a,b,n],id)=>
 [key,{key,id,name,flight,pattern,a:rgb(a),b:rgb(b),n}]));
// Extension effects keep legacy IDs stable. Reuse a matching launch/contact pair
// while taking names, skill data and pigment from the actual roster.
export function registerSkills42(){
 for(const row of heroData42){
  const names=[...row.attack.map(a=>a[0]),row.support[0],row.support[3]];
  names.forEach((name,i)=>{
   const key=`leader:${row.id}:${i}`,source=book[`leader:${row.fx}:${i}`];
   book[key]??={...source,key,name,id:Object.keys(book).length,a:i<2?rgb(row.attack[i][1].slice(1)):source.a};
  });
 }
}
export function spell(key,seed){
 if(!Object.hasOwn(book,key))registerSkills42();
 if(!Object.hasOwn(book,key)) throw Error('Tuntematon taito: '+key);
 const cast={...book[key],seed:(seed^Math.imul(book[key].id+1,7919))>>>0};
 cast.draw=(ctx,progress,unit,origin,targets,actors)=>renderCast(ctx,cast,progress,unit,origin,targets,actors);
 return cast;
}