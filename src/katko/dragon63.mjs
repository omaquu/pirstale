// Original ink and wash: bronze-horned river wyrm. Work in the same 192 px
// space as the saddle so that the staff, light and silhouette stay attached.
const ink='#150f22', bronze='#dd9850', edge='#98ded1';
const paths=new Map();
function brush(c){
  function wash(x,y,u,v,...stops){
    const g=c.createLinearGradient(x,y,u,v);
    stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g;
  }
  function paint(d,fill,line=ink,w=1.6){
    if(!paths.has(d))paths.set(d,new Path2D(d));
    const p=paths.get(d);
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(line){c.lineWidth=w;c.strokeStyle=line;c.stroke(p)}
  }
  return {wash,paint};
}

// The wing elbow leads the membrane and the three hooked digits. Avoid a
// scale-through-zero flip: foreshorten the span on the recovery stroke.
function wing(c,side,root,beat,turn,fore){
  const up=Math.sin(beat), lag=Math.sin(beat-.78), reach=.89-.07*Math.cos(beat);
  c.save();c.translate(side*root,0);c.scale(side,1);
  const near=side<0, oblique=turn*(near?1:-1);
  c.transform(reach*(.97+.1*oblique),.20*oblique,0,1,0,0);
  const wrist=58-up*26-fore*6, tip=55-lag*34-fore*6;
  const {wash}=brush(c);
  const red=wash(52,wrist,61,126,'#331a38','#833041','#e47746','#8e3039','#31172b');
  const limb=wash(13,102,71,wrist,ink,'#12605d','#68beb0','#203248');
  const line=(d,fill,color,w)=>{
    const p=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(color){c.lineWidth=w;c.strokeStyle=color;c.stroke(p)}
  };
  const bone=`M0 104Q24 108 30 ${wrist+30}Q46 ${wrist-6} 61 ${wrist}Q83 ${wrist+1} 101 ${tip}`;
  const a=tip+46,b=wrist+66+lag*8,d=wrist+77+up*6;
  line(bone+`Q80 ${tip+24} 92 ${a}Q68 ${a-5} 69 ${b}Q44 ${b-14} 42 ${d}Q17 111 0 124Z`,red,ink,2);
  for(const [x,y,bend] of [[92,a,6],[69,b,-5],[42,d,-9],[11,122,-11]]){
    const rib=`M59 ${wrist}Q${(x+59)/2+bend} ${(wrist+y)/2} ${x} ${y}`;
    line(rib,null,'#3b1728',3.3);line(rib,null,'#f3a761',1.25);
    line(`M60 ${wrist+5}Q${(x+59)/2+bend+6} ${(wrist+y)/2} ${x+2} ${y-8}`,null,'#ffb56666',1.4);
  }
  line(`M58 ${wrist+5}Q63 ${wrist+18} 82 ${a-12}M58 ${wrist+5}Q51 ${wrist+27} 57 ${b-11}M55 ${wrist+6}Q43 ${wrist+32} 32 ${d-25}`,null,'#ffe7a342',1.8);
  line(bone,null,ink,8);line(bone,null,limb,5.4);line(bone,null,edge,1.15);
  line(`M52 ${wrist+1}Q58 ${wrist-15} 70 ${wrist-12}L61 ${wrist-3}L66 ${wrist+1}L56 ${wrist+6}Z`,'#ffdf99',ink,1.4);
  c.restore();
}

export function wyrmHead63(c,front=false,back=false){
  const {wash,paint}=brush(c);
  const horn=wash(-15,-30,-8,0,'#ffedbe','#f5b858','#9c4729',ink);
  const bone=wash(-5,-16,6,16,'#a4e7cd','#228886','#164658','#0d192f','#529b89');
  for(const i of front?[-1,1]:[1]){
    c.save();c.scale(i,1);
    paint(front?'M5 -8Q16 -18 15 -31Q24 -21 14 -4L19 -8L13 5Z':
      'M-2 -8Q-21 -10 -28 -29Q-17 -17 3 -18L-6 -23Q8 -22 11 -9Z',horn);
    paint(front?'M9 -11L17 -20M13 1L25 -10L19 4L24 2L15 14L10 15Z':
      'M-10 -6L-25 -14L-20 -2L-30 -4L-15 9L-19 14L-3 10Z',bone);
    c.restore();
  }
  if(front){
    paint('M0 -15L13 -10L16 0L10 14L7 22L0 24L-7 22L-10 14L-16 0L-13 -10Z',bone);
    if(back){paint('M0 -11L9 2L0 15L-9 2Z',bronze);return}
    for(const a of [-1,1]){
      c.save();c.scale(a,1);
      paint('M3 3L13 -2L10 4L5 6Z','#ffba29');paint('M4 3L10 1',null,'#fff6b0',1.4);
      paint('M3 12L8 13L5 17Z',ink);paint('M10 15L8 24L5 20Z','#fff2c7');c.restore();
    }
    paint('M0 -15L4 -6L0 5L-4 -6Z',horn);paint('M-7 19Q0 22 7 19',null,ink);
  }else{
    paint('M-14 -7L2 -15L15 -12L22 -3L32 0L30 9L24 12L24 16L6 18L-6 10L-17 8L-11 0Z',bone);
    paint('M-9 0L-17 -5L-8 -14L14 -13L18 -9L3 -4Z',bone);
    paint('M-12 4L0 6L-11 12L-20 11Z',bone);
    paint('M4 -2L15 -6L13 0L8 2Z','#ff9116');paint('M6 -2L12 -3',null,'#ffffb1',1.8);
    paint('M26 2L30 4L26 6Z',ink);paint('M4 7Q18 14 29 9L24 15L10 13Z','#611d2b');
    paint('M12 10L15 16L17 11M22 11L23 18L26 10','#ffefc0',ink,.8);
    paint('M-11 -7L0 -16L-6 -11L9 -13M1 4L-7 8M18 0L24 1',null,edge,1.1);
  }
}

// Trim the existing dressed saddle along the reins and the horse's ears.
const cuts=[
  'M0 0H120L110 76L104 88L103 122L84 111L66 104L0 113Z',
  'M0 0H107L96 71L86 79L77 86L65 118L34 96L0 91Z',
  'M0 0H104V101L74 96L68 79L45 79L32 98L0 96Z',
  'M0 0H111V99L70 101L48 114L33 89L24 77L14 71Z',
  'M40 0H158V111L91 105L66 117L54 99L54 84L45 72Z',
  'M21 0H109V111L48 109L19 87L31 66Z',
  'M0 0H92V105H0Z',
  'M0 0H87L80 67L91 86L67 108H0Z',
];
const masks=[];
export function fly63(c,im,unit,time,dir){
  const beat=time*4.5, lift=3+3*Math.sin(beat-1.6);
  const front=dir===2||dir===6,side=dir===0||dir===4,back=dir>=5;
  const sign=dir>=3&&dir<=5?-1:1,turn=front?0:side?1:.65,fore=back?-1:side?0:1;
  const {wash,paint}=brush(c);
  c.save();c.scale(unit/192,unit/192);c.translate(0,-192-lift);c.scale(sign,1);
  c.lineJoin='round';c.lineCap='round';
  const scales=wash(0,84,5,142,ink,'#62bbae','#19646a','#152943','#070d1d');
  const belly=wash(0,108,0,145,'#4e2124','#bc6034','#f2b961','#451929');
  const root=front?15:side?3:9;
  function tail(){
    c.save();c.translate(-26*turn,112);c.rotate(Math.sin(beat-.95)*.14);
    if(front)c.rotate(back?-1.48:2.08);
    c.scale(front?.86:1,1);
    paint('M10 -12C-39 -8 -34 39 -71 16L-77 5L-86 7L-79 14L-87 14L-74 20C-44 51 -33 15 11 17Z',wash(-34,4,-33,30,'#52b9ad','#105565',ink));
    paint('M-65 22L-51 26L-54 19L-45 21L-45 12L-37 16L-38 6L-30 10L-29 1L-14 -1',bronze);
    paint('M-60 25Q-52 35 -32 18',null,edge,1.4);c.restore();
  }
  function neck(){
    c.save();c.translate(0,Math.sin(beat-.7)*2);
    if(front){
      paint('M-17 122Q-24 109 -11 86L11 86Q24 109 17 122L0 144Z',scales);
      c.translate(0,back?78:109);
    }else{
      c.scale(side?1:.84,1);
      paint('M6 105C44 110 31 66 66 77L53 85L67 85C45 91 67 134 15 136Z',scales);
      paint('M22 108L21 98L29 98L27 86L36 89L36 76L46 81L49 71L59 82',bronze);
      paint('M16 130Q47 125 48 94L57 96Q57 131 25 139Z',belly);
      paint('M46 107L55 110M41 117L49 122M31 124L39 132',null,ink,1.3);
      c.translate(58,back?76:side?89:104);c.rotate(back?-.34:.15);
    }
    wyrmHead63(c,front,back);c.restore();
  }
  if(!back)tail();
  wing(c,1,root,beat,turn,fore);
  if(front||back)wing(c,-1,root,beat,turn,fore);
  if(back)neck();
  for(const a of [-1,1]){
    c.save();c.translate(a*(front?14:28),123);c.scale(front?a:1,1);
    paint('M-12 -4Q-15 13 -4 17L-8 26L-2 23L6 28L1 18L10 20L5 11L10 -5Z',scales);
    paint('M0 20L7 26L5 20M6 16L13 21L10 15','#f9d793',ink,1);c.restore();
  }
  c.save();c.scale(front?.61:1,1);
  paint('M-52 117C-37 70 42 75 43 114Q39 141 0 138Q-27 135 -52 117Z',scales);
  paint('M-33 119L-18 126L-4 122L10 127L19 122L26 132Q-5 150 -33 119Z',belly);
  paint('M-29 98Q-14 112 4 100L2 118L-19 124Z','#633129');
  paint('M-32 99Q-14 114 4 101L2 118L-19 124Z',null,bronze,2);c.restore();
  if(!front){
    // Overlapping shoulder scutes and the near stirrup cover the saddle seam.
    for(let i=0;i<5;i++){
      c.save();c.translate(6+i*5,110+i%2*4);
      paint('M-3 -3Q0 5 5 1L0 6Z','#164153','#559f8b',.85);c.restore();
    }
  }
  if(!front&&!im.rider64){
    c.save();c.translate(side?12:1,102);
    paint('M-6 0L6 -3L4 13L10 17L9 20L-6 20Z',wash(-5,0,6,0,ink,'#743c32','#a5653d',ink));
    paint('M-8 12L-7 21L11 21L7 12M-6 5L4 3',null,bronze,1.3);c.restore();
  }
  if(back)tail();
  if(!front&&!back)wing(c,-1,root,beat,turn,fore);
  c.save();c.scale(sign,1);c.translate(-im.width/4,0);
  if(!im.rider64)c.clip(masks[dir]??=new Path2D(cuts[dir]));
  c.drawImage(im.rider64??im,0,0,im.width/2,192);c.restore();
  if(!back)neck();
  c.restore();return lift/192;
}