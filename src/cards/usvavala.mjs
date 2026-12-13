// Printed editions have one permanent rarity per identity, independent of rolled affixes.
export const usvavala = [
  { id:'sumu', name:'Sumu', title:'Savunoita', tier:0, affinity:'Taikuri',
    lore:'Sumu heittää kiukaalle kauhallisen vettä ja päästää savulinnun etsimään eksyneitä.' },
  { id:'vaski', name:'Vaski', title:'Kellotaikuri', tier:0, affinity:'Taikuri',
    lore:'Vasken messinkikuoriainen käy aina minuutin edellä. Se ehtii varoittaa isäntäänsä juuri ajoissa.' },
  { id:'kajo', name:'Kajo', title:'Majakkasotilas', tier:0, affinity:'Lähitaistelija',
    lore:'Kajo pitää lyhtyä rannalla vielä kauan sen jälkeen, kun majakan tuli on sammunut.' },
  { id:'sara', name:'Sara', title:'Rajavartija', tier:0, affinity:'Jousiampuja',
    lore:'Sara tunnistaa jokaisen jalanjäljen rajametsässä. Aamulla hangessa kulki joku ilman jalkoja.' },
  { id:'luoto', name:'Luoto', title:'Luotosamaani', tier:0, affinity:'Parantaja',
    lore:'Kun Luoto puhaltaa kotiloon, meri palauttaa yhden asian, jonka se on vienyt.' },
  { id:'sointu', name:'Sointu', title:'Tähtitaikuri', tier:2, affinity:'Taikuri',
    lore:'Sointu kätkee pudonneet tähdet lasipalloihin. Yksi niistä on alkanut lyödä kuin sydän.' },
  { id:'rauta', name:'Rauta', title:'Linnankapteeni', tier:2, affinity:'Tankki',
    lore:'Rauta vannoi pitävänsä portin auki viimeisellekin pakolaiselle. Portista jäi jäljelle vain hänen kilpensä.' },
  { id:'naava', name:'Naava', title:'Pihlajadruidi', tier:2, affinity:'Parantaja',
    lore:'Naava kasvattaa jäätyneeseen maahan valkoisen kukan jokaista parantamaansa haavaa kohden.' },
  { id:'pihka', name:'Pihka', title:'Suonoita', tier:3, affinity:'Taikuri',
    lore:'Pihka tietää, miksi suo kuplii pakkasellakin. Pullon korkki raottuu, ja koko korpi pidättää hengitystään.',
    ultimate:{ name:'Suonhenki', template:'Selia', summary:'Suonhenki (2.25× hyökkäys)' } },
  { id:'kaiku', name:'Kaiku', title:'Myrskysamaani', tier:3, affinity:'Taikuri',
    lore:'Kaiku lyö rumpua vain kerran. Toisen lyönnin vastaa ukkonen pilvien yläpuolelta.',
    ultimate:{ name:'Ukkoslintu', template:'Iris', summary:'Ukkoslintu (2.35× salamaisku)' } },
  { id:'otava', name:'Otava', title:'Ikimetsän druidi', tier:4, affinity:'Parantaja',
    lore:'Otavan sarviin syttyy valo jokaisesta kodista, johon hänen pöllönsä on johdattanut matkalaisen.',
    ultimate:{ name:'Lehdon vala', template:'Astra', summary:'Lehdon vala (+18 HP, +12 kilpi, +5 hyökkäys)', buffText:'LEHDON VALA · +18 HP, +12 KILPI & +5 HYÖKK.' } },
  { id:'halla', name:'Halla', title:'Pimennyksen noita', tier:5, affinity:'Taikuri',
    lore:'Kun aurinko katosi, Halla irrotti revontulet taivaalta ja punoi niistä polun kotiin.',
    ultimate:{ name:'Kaamoskehä', template:'Vesper', summary:'Kaamoskehä (2.25× jääisku)' } },
]

export const usvaPack = { id:'usvavala', name:'Usvavala', theme:'Pohjolan noidat ja erämaiden vartijat',
  color:'#83ebcf', background:'forest', portrait:'usvavala/halla.webp', heroes:usvavala.map(h=>h.name), active:true }
const fixed = new Map(usvavala.map(h=>[h.name,h]))
if (fixed.size!==usvavala.length || usvavala.filter(h=>h.tier===5).length>1) throw new Error('Invalid printed series')
export const fixedHero = name => fixed.get(name)
export const supportsTier = (name,tier) => !fixed.has(name) || fixed.get(name).tier===tier
export const usvaDistribution = [76,0,15,7,1.75,.25]
const counts = usvaDistribution.map((_,i)=>usvavala.filter(h=>h.tier===i).length)
export const printedWeight = (name,tier) => supportsTier(name,tier) ? usvaDistribution[tier]/Math.max(1,counts[tier]) : 0
