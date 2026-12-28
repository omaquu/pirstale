import {colors51,symbols51,defaultFlag51,validateFlag51} from './flag51.mjs';
import {badge51,dyes51,drawBanner39} from './banner39.mjs';

// On a short landscape phone, dock beside the cards instead of shrinking
// their prints and nameplates to make room for a third row.
export function flagPicker51(s,u,start,base,max){
  const {W,H,c,hit,txt}=u,m=s.enrolling,flag=m.flag51;
  const dock=W>=460&&H<390,wide=W>=560&&!dock;
  const available=base-start;
  const per=6, pages=Math.ceil(symbols51.length/per);
  const page=m.symbolPage61??Math.floor(flag.symbol/per);
  let h;
  if(dock)h=Math.min(190,available);
  else if(wide)h=Math.min(144,Math.max(98,H*.17));
  else h=Math.min(H<555?143:190,Math.max(94,available-134));
  // In the shortest dock, put the preview beside the swatches. Leave at
  // least two 100px card lanes or the page arrows would split the pair.
  const tiny=dock&&h<122;
  const laneWidth=max-(dock?202:0)-(tiny?82:0);
  const cell=wide?Math.min(54,Math.floor((W-24)/15)):
    Math.max(1,Math.floor(Math.min(50,(h-(tiny?0:40))/2,laneWidth/6)));
  const top=base-h,group=6*cell,mid=dock?(W+max-group)/2:W/2;
  const preview=wide||tiny?h:h-cell*2;
  const staff=tiny?Math.min(h,80):wide?Math.min(h*1.30,W-group*2-30):Math.min(130,preview*1.35);
  const cx=tiny?mid-group/2-42:wide?mid:mid-group*.26,cy=top+preview/2;
  // Crop only the lower shaft. The hoist, travelling folds and crest remain
  // the same as those on the map, including the reduced-motion pose.
  c.save();c.beginPath();c.rect(0,top,W,preview);c.clip();
  drawBanner39(c,cx-staff*.4,cy+staff*.61,staff,performance.now()/1000,s.reduce?0:1,'player','vale',flag);
  c.restore();
  const cream='#fff2cd',gold='#ffd894';
  if(!wide&&!tiny){
    txt('Oma lippu',mid+group*.18,cy-10,17,gold,'center',group*.6,true);
    txt(colors51[flag.color]+' · '+symbols51[flag.symbol],mid+group*.18,cy+11,13,cream,'center',group*.6);
  }
  function lane(key,title,list,side){
    const x=wide?mid+side*(group+staff+10)/2-group/2:mid-group/2;
    const y=wide?cy-cell/2+11:base-(side<0?2:1)*cell;
    if(wide)txt(title+' · '+list[flag[key]],x+group/2,y-17,16,gold,'center',group,true);
    const start=key==='symbol'?page*per:0;
    const pitch=key==='symbol'?group/(per+1):cell;
    if(key==='symbol'){
      const left=x+pitch*per;
      u.plate(left+1,y+1,pitch-2,cell-2,1);
      txt(`${page+1}/${pages} ›`,left+pitch/2,y+cell/2,Math.min(15,cell*.4),cream,'center',pitch-4,true);
      hit(left,y,pitch,cell,'Lisää tunnuksia',()=>{
        if(!s.busy&&s.enrolling===m)m.symbolPage61=(page+1)%pages;
      });
    }
    list.slice(start,start+per).forEach((name,col)=>{
      const i=start+col,a=x+col*pitch,b=a+pitch/2,v=y+cell/2,on=flag[key]===i;
      const size=Math.min(cell,pitch);
      const hot=s.mx>=a&&s.mx<a+pitch&&s.my>=y&&s.my<y+cell;
      c.save();c.beginPath();c.arc(b,v,size*.396,0,Math.PI*2);
      c.strokeStyle=on?'#fff5b4':hot?cream:'#b58b59';c.lineWidth=on?3:1.2;
      if(on){c.shadowColor='#ffbd60';c.shadowBlur=8}c.stroke();c.restore();
      seal(c,b,v,size*.75,key==='color'?i:5,key==='symbol'?i:null);
      if(on){
        c.save();c.translate(b+size*.28,v+size*.28);
        c.beginPath();c.arc(0,0,cell*.15,0,Math.PI*2);c.fillStyle='#ffe198';c.fill();
        c.beginPath();c.moveTo(-3,0);c.lineTo(-1,2.5);c.lineTo(3,-2.5);c.strokeStyle='#321921';c.lineWidth=2;c.stroke();c.restore();
      }
      hit(a,y,pitch,cell,title+' · '+name,()=>{
        if(!s.busy&&s.enrolling===m)m.flag51={...m.flag51,[key]:i};
      });
    });
  }
  lane('color','Väri',colors51,-1);lane('symbol','Tunnus',symbols51,1);
  const inset=dock?group+(tiny?82:0):0;
  return {rowH:dock?available:top-start,cardMid:(W-inset)/2,cardMax:max-inset};
}

function seal(c,x,y,d,color,symbol){
  c.save();c.translate(x,y);c.scale(d/140,d/140);
  const silk=c.createLinearGradient(-63,-45,60,55);
  const [dark,mid,bright]=dyes51[color];
  for(const [t,col] of [[0,dark],[.33,bright],[.55,mid],[1,dark]])silk.addColorStop(t,col);
  c.beginPath();c.arc(0,0,69,0,Math.PI*2);c.fillStyle=silk;c.fill();
  if(symbol!=null){
    const path=badge51(symbol);
    c.lineJoin='round';c.lineWidth=7;c.strokeStyle='#321921';c.stroke(path);
    c.fillStyle='#ffe397';c.fill(path,'evenodd');
  }
  c.restore();
}

// The town list expects an ART key for its inset roundel. Cache one small
// local print per design; use the live cloth renderer for the enlistment.
function roundel(color,symbol){
  if(typeof ART==='undefined'||typeof document==='undefined')return;
  const key=`flag51-${color}-${symbol??'dye'}`;
  if(!ART[key]){
    const tile=document.createElement('canvas');tile.width=tile.height=96;
    seal(tile.getContext('2d'),48,48,98,color,symbol);
    ART[key]=tile.toDataURL();
  }
  return key;
}

export function flagMenu51(s,row){
  const m=s.m,current=s.g.strategy46?.flag51;
  const flag=m.flag51??(validateFlag51(current)?current:defaultFlag51);
  const {color,symbol}=flag;
  const change=(key,n)=>()=>{
    if(!s.busy&&s.m===m)m.flag51={...flag,[key]:(flag[key]+1)%n};
  };
  row('Vaihda väri',`${colors51[color]} · ${color+1}/${colors51.length}`,change('color',colors51.length),false,roundel(color));
  row('Vaihda tunnus',`${symbols51[symbol]} · ${symbol+1}/${symbols51.length}`,change('symbol',symbols51.length),false,roundel(5,symbol));
  row('Edellinen tunnus',symbols51[(symbol+symbols51.length-1)%symbols51.length],()=>{
    if(!s.busy&&s.m===m)m.flag51={color,symbol:(symbol+symbols51.length-1)%symbols51.length};
  });
  const label=colors51[color]+' · '+symbols51[symbol];
  row('Vahvista lippu',label,()=>{
    if(!s.busy&&s.m===m)s.send('flag51',color,symbol,()=>{if(s.m===m)s.close()});
  },true,roundel(color,symbol));
  return {title:'Oma lippu',sub:'Valitse väri ja tunnus.'};
}
