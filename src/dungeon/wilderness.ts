import { glow, noise, oval, poly, slab, type Brush } from './pigment'

// Draw into the static world atlas. Small clusters share the tile's seed but
// never consume layout, encounter or loot rolls.
function grass(c:Brush,x:number,y:number,n:number) {
  oval(c,'#06262c80',x,y+1,8,2)
  for(let i=-2;i<=2;i++) {
    const h=4+noise(i,n)*9
    poly(c,i<0?'#abcc53':i===0?'#5ea841':'#32814c',x+i*2-2,y,x+i*4,y-h,x+i*2+2,y)
  }
  if(n>.63) {
    oval(c,n>.8?'#ff8b67':'#ffce53',x-3,y-10,3.8,2.7)
    oval(c,'#fff6bb',x-3,y-11,1.8,1.3)
  }
}

function bolete(c:Brush,x:number,y:number,h:number) {
  oval(c,'#0e2426',x,y,h*.82,h*.34)
  oval(c,'#ffdea4',x,y-h*.33,h*.24,h*.46)
  oval(c,'#792443',x,y-h*.72,h*.72,h*.4)
  oval(c,'#ef4a39',x,y-h*.87,h*.7,h*.46)
  oval(c,'#ffb25c',x-h*.23,y-h*1.03,h*.34,h*.17)
  oval(c,'#fff8c6',x+h*.24,y-h*.82,h*.12,h*.1)
}

function fir(c:Brush,x:number,y:number,size:number,n:number) {
  c.save(); c.translate(x,y); c.scale(size,size)
  oval(c,'#091f2ada',0,2,37,11)
  poly(c,'#382538',-9,-52,10,-52,8,-7,22,4,0,1,-17,6,-8,-8)
  poly(c,'#865039',-5,-42,0,-36,-1,-5,-14,4,-6,-7)
  for(let j=0;j<4;j++) {
    const w=43-7*j, top=-56-j*17
    const shade=['#083337','#0c4640','#165a49','#287653'][j]
    const sun=['#14644c','#238552','#4c9f55','#8eb94b'][j]
    poly(c,'#092432',0,top-5,-w,top+34,-w*.4,top+32,-w*.58,top+40,0,top+37,w*.45,top+42,w*.36,top+35,w,top+38)
    for(let i=-4;i<=4;i++) {
      const a=i/4, tip=top+32-6*Math.abs(a)+noise(i,n+j)*9
      poly(c,a<-.22?sun:shade,0,top-5,a*w-w*.27,tip-6,a*w,tip,a*w+w*.19,tip-8)
      poly(c,i<0?'#affb823e':'#8acc6954',a*w*.38,top+5,a*w-w*.18,tip-10,a*w,tip-6)
    }
  }
  c.restore()
}

export function grove(c:Brush,n:number,border:boolean,tall:boolean,bridge:number) {
  slab(c,0,62,'#125441','#243a3b','#182538',53)
  if(bridge) {
    c.save();c.scale(bridge,1)
    for(let i=0;i<5;i++) {
      const x=-52+i*10.4,y=i*5.4
      poly(c,'#422737',x,y,x+51,y-27,x+62,y-21,x+10,y+6)
      poly(c,i%2?'#a56542':'#885038',x,y,x+51,y-27,x+60,y-22,x+9,y+5)
      poly(c,'#f1bb71',x,y,x+51,y-27,x+36,y-17,x+5,y)
      oval(c,'#3e2e34',x+11,y-1,2,1.6)
      oval(c,'#3e2e34',x+49,y-21,2,1.6)
    }
    c.restore();return
  }
  for(let i=0;i<74;i++) {
    const u=noise(i,n)*2-1,v=noise(n+1,i+5)*2-1
    const x=(u-v)*25,y=(u+v)*13
    const r=4+noise(i+2,n)*10
    oval(c,['#19634e','#1c6946','#377946','#488446','#235a46'][i%5],x,y,r,r*.39)
    if(i>46) oval(c,i%3?'#98ba50':'#a0dc78',x,y,1+r*.12,1.2)
  }
  if(!border) {
    for(let i=-1;i<=1;i++) {
      const x=i*21,y=(noise(n,i+12)-.5)*12
      oval(c,'#4e643a',x,y,19,10)
      oval(c,'#897043',x,y,15,7)
      oval(c,'#b19157',x-2,y-2,10,3)
      grass(c,x+3,y+10,noise(n,i))
    }
    return
  }
  if(tall) {
    fir(c,-22,2,.56+n*.24,n)
    fir(c,12,8,.8+noise(n,9)*.35,n+1)
  }
  for(let i=-3;i<=3;i++) {
    const x=i*12,y=21-5*Math.abs(i)
    grass(c,x,y,noise(i,n))
    if(i===1||i===2) bolete(c,x,y+1,i===1?10:17)
  }
  glow(c,-21,0,27,'#88f64e52')
}

function sandstone(c:Brush,n:number,tall:boolean) {
  const h=tall?41+Math.floor(n*45):14
  for(let j=0;j<h;j+=11) {
    const w=42-(j/h)*17+noise(j,n)*6
    slab(c,-j-6,13,'#ea9c5a',j%3?'#bc5938':'#d3763c',j%3?'#833732':'#9a3930',w)
    poly(c,'#71343394',-w*.7,-j+w*.34-5,-w*.32,-j+w*.36,-w*.15,-j+w*.52,-w*.66,-j+w*.41)
  }
}

function cactus(c:Brush,size:number) {
  c.save();c.scale(size,size)
  oval(c,'#71323495',9,0,24,7)
  for(const [x,y,h,w] of [[-16,-11,23,5],[16,-18,23,5],[0,0,55,8]]) {
    if(x) {
      c.fillStyle='#135051'; c.fillRect(Math.min(0,x),y-6,Math.abs(x),10)
      c.fillStyle='#619051'; c.fillRect(Math.min(0,x),y-6,Math.abs(x),4)
    }
    for(const [i,tone] of ['#174a47','#358059','#92ac52'].entries()) {
      const right=w*(1-i*.71)
      c.fillStyle=tone; c.fillRect(x-w,y-h,w+right,h)
      oval(c,tone,x+(right-w)/2,y-h,(right+w)/2,w*.82)
    }
    for(let i=0;i<h;i+=9) oval(c,'#ffe7a7',x-w*.44,y-i,1,1.7)
  }
  for(const i of [-1,0,1]) oval(c,i===0?'#ffb359':'#fd475c',i*4,-62-Math.abs(i),3,5)
  c.restore()
}

function obelisk(c:Brush) {
  slab(c,-9,12,'#dc8143','#9e432d','#55273a',26)
  slab(c,-74,65,'#efad5c','#b9592e','#692933',18)
  for(const y of [-67,-21]) {
    slab(c,y,6,'#dd8241','#167779','#103d57',19)
    slab(c,y-2,3,'#ffbc5f','#ffb347','#b2632f',19)
  }
  poly(c,'#ffd979',-18,-74,0,-107,0,-64)
  poly(c,'#d47236',18,-74,0,-107,0,-64)
  poly(c,'#5e2636',-10,-57,-3,-44,-10,-29,-16,-46)
  poly(c,'#6df5cf',-10,-51,-7,-44,-10,-36,-13,-45)
  glow(c,-10,-44,23,'#4cfcd777')
}

export function dunes(c:Brush,n:number,border:boolean,tall:boolean) {
  slab(c,0,63,'#e19752','#aa5032','#783839',53)
  for(let i=0;i<6;i++) {
    const x=(noise(i,n)-.5)*39,y=(noise(n,i)-.5)*23
    poly(c,'#ba593439',x-25,y+8,x-3,y-3,x+25,y-7,x+4,y-2,x-3,y+5)
    poly(c,'#ffd179aa',x-25,y+8,x-3,y-5,x+25,y-7,x-3,y-2)
  }
  for(let i=0;i<38;i++) {
    const x=(noise(i+7,n)-.5)*77,y=(noise(n,i)-.5)*(48-Math.abs(x))
    oval(c,i%2?'#99493192':'#ffe598',x,y,1+i%3,.9)
  }
  if(!border) return
  if(n<.37) sandstone(c,n,tall)
  else if(tall && n>.71) obelisk(c)
  else {
    cactus(c,tall?.86+n*.4:.42)
    c.translate(-20,5);cactus(c,.35)
  }
  for(let i=0;i<5;i++) {
    const x=i*8-4,y=21-Math.abs(x)*.5
    poly(c,'#8a392c',x-6,y,x,y-8,x+6,y-2,x+4,y+1)
    poly(c,'#ffe096',x-6,y,x,y-8,x+2,y-4)
  }
}
