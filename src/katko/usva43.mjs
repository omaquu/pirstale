// Usvavalan painokset. Kertoimet käyttävät suoraan fyysisen kortin hyökkäystä.
// Järjestys: isku, erikoisisku, hoito + suoja, murto + heikennys.
// Tehosteiden avaimet viittaavat olemassa oleviin lento- ja osumakuvioihin.
export const prints43=[
  {
    id:'sointu',name:'Sointu',affinity:'Taikuri',
    attack:[['Tähtikipinä','#fff090',[['hit',.64]]],
      ['Lasitähti','#c3acff',[['hit',.38],['burst',.29]]]],
    support:['Tähtisyke',8,5,'Valosärö',6,6],
    cues:['unit:3','unit:4','leader:sumu:2','leader:sara:3'],
    perk:{gate:'Tähtikehä pysäyttää parven kärjen (−7 uhkaa parviaallossa).',swarm:7,
      mine:'Poimii joka toisesta kuormasta yhden lisäsirpaleen.',extra:{shards:1},every:2,evade:3}
  },
  {
    id:'naava',name:'Naava',affinity:'Parantaja',
    attack:[['Pihlajanpiikki','#b7ed76',[['hit',.56]]],
      ['Juurisuoja','#76c99c',[['hit',.34],['ward',4]],'Isku 34 % · haavoittuneimmalle omalle 4 kilpeä.']],
    support:['Valkokukka',11,3,'Juurikahle',4,8],
    cues:['unit:13','unit:7','leader:sara:2','leader:sumu:3'],
    perk:{gate:'Pihlaja sitoo hyökkääjiä (−4 uhkaa).',guard:4,
      mine:'Kerää kuorman mukana yhden yrtin.',extra:{herb:1},save:4}
  },
  {
    id:'pihka',name:'Pihka',affinity:'Taikuri',
    attack:[['Suokupla','#bde052',[['hit',.61]]],
      ['Syövyttävä usva','#85bf4b',[['sunder',8],['hit',.41]]]],
    support:['Pihkaside',7,5,'Suonsilmä',10,3],
    cues:['unit:8','unit:21','leader:sara:2','unit:8'],
    perk:{gate:'Suokaasu ruokkii riimuja ilman voimakidettä joka toinen aalto.',free:true,
      mine:'Kerää joka toisesta kuormasta kaksi yrttiä.',extra:{herb:2},every:2,hunt:2}
  },
  {
    id:'kaiku',name:'Kaiku',affinity:'Taikuri',
    attack:[['Rummunisku','#e2c3ff',[['hit',.63]]],
      ['Ukkoskaiku','#80dbff',[['hit',.4],['hit',.24]]]],
    support:['Rumpupiiri',6,7,'Jyrähdys',5,7],
    cues:['unit:15','leader:sumu:1','leader:rauta:2','unit:15'],
    perk:{gate:'Ukkonen hajottaa parven (−8 uhkaa parviaallossa).',swarm:8,
      mine:'Irrottaa joka toisesta kuormasta kaksi lisämalmia.',extra:{ore:2},every:2,hunt:2}
  },
  {
    id:'otava',name:'Otava',affinity:'Parantaja',
    attack:[['Pöllön syöksy','#ffd787',[['hit',.57]]],
      ['Lehdon valo','#a9efb2',[['hit',.32],['heal',4]],'Isku 32 % · haavoittuneimmalle omalle 4 HP.']],
    support:['Sarvikruunu',9,6,'Eksytys',3,9],
    cues:['leader:sumu:0','unit:3','leader:sara:2','unit:21'],
    perk:{gate:'Ikipuut suojaavat porttia (−5 uhkaa).',guard:5,
      mine:'Pöllö tuo evään joka kolmannen kuorman mukana.',extra:{food:1},every:3,save:4}
  },
  {
    id:'halla',name:'Halla',affinity:'Taikuri',
    attack:[['Revontulinuoli','#90ffe7',[['hit',.65]]],
      ['Jääkehä','#9bcaff',[['sunder',4],['hit',.35],['burst',.21]]]],
    support:['Kajon verho',5,8,'Kaamos',8,5],
    cues:['unit:4','unit:1','leader:sumu:2','unit:23'],
    perk:{gate:'Revontulet sytyttävät riimut ilmaiseksi joka toinen aalto.',free:true,
      mine:'Erottelee joka toisesta kuormasta kaksi lisäsirpaletta.',extra:{shards:2},every:2,evade:3}
  }
];
