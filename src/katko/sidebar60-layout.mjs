// Sizes in canvas CSS pixels. Never scale the strategy desk like the classic
// 432 × 1152 print: that would reserve 750px on a 2000px-tall monitor.
export function expeditionWidth(W,H){
  const limit=Math.min(256,165+H*.068);
  const short=H<500;
  return Math.max(1,Math.floor(Math.min(limit,Math.max(short?160:104,W*.29),W*(short?.44:.36))));
}

// A single fit for the static print, live compass and pointer. At phone heights
// the compass shares a row with the holding; the links never cover the chart.
export function chart46(w,h,folded=false,alert=false){
  const pad=Math.min(11,Math.max(5,Math.round(w*.04))),inner=w-2*pad;
  const thin=inner<143, split=h<500, paired=split||(!thin&&h<770);
  const font=Math.min(15,Math.max(11,w*.061),h*.032);
  const roomy=inner>=182 && h>=690,columns=h>=1170?1:2;
  const linkH=Math.round(Math.min(50,Math.max(29,h*.048)));
  const links=pad+linkH*(paired?1:2);
  const toolH=Math.round(Math.min(46,Math.max(30,h*.04)));
  const rows=roomy&&!folded?6/columns:0;
  const clockH=Math.round(Math.min(46,Math.max(26,h*.043)));
  const tools=h-pad-clockH-rows*toolH;
  const foot=Math.round(Math.min(41,Math.max(20,h*.039)));
  const endH=Math.round(Math.min(54,Math.max(26,h*.054)));
  const stack=alert && inner<116 && h>=558;
  const end=tools-foot-endH-(stack?endH+3:0);
  const moveH=Math.round(Math.min(54,Math.max(25,h*.049)));
  const width=split?Math.floor(w*.4):w;
  // Reserve two or four rows of 24px troop targets plus header and gutters
  // before fitting the compass. A pending siege must not erase the Hero.
  const company=inner<110?137:78;
  const district=split?0:Math.round(Math.min(112,Math.max(56,h*.096)));
  const free=end-links-2*pad-district-moveH;
  const preferred=h*(split?.19:rows?.201:.235);
  const size=Math.max(32,Math.floor(Math.min(width-2*pad,preferred,free-company-36)));
  const top=links+size+2*pad;
  const cityH=split?size+pad:district;
  const start=top+district,body=end-start-moveH;
  const hand=Math.round(Math.max(24,Math.min(body*(thin?.44:.47),body-company)));

  return {pad,inner,font,linkH,links,paired,clockH,toolH,tools,rows,columns,roomy,
    width,size,split,top,cityH,start,hand,move:start+hand,moveH,end,endH,foot,stack};
}