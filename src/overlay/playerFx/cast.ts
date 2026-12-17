import type { Vector3 } from 'three'
import type { Brush } from './Brush'
import type { Spell } from './catalog'

const { sin, cos, PI, max, min, pow } = Math
const tau = PI * 2
const white = 0xfff8d9
const shades: Record<string, number[]> = {
  fire: [0xff3514,0xffac20], water: [0x177bff,0x66fffa], ice: [0x4ab6ff,0xbcfcff],
  lightning: [0x9752ff,0xf5ff57], volt: [0x7d45fb,0xffff8c], electric: [0x8e61ff,0xf9ff93],
  arcane: [0x883bfb,0xf7a4ff], neon: [0xca175e,0xff85c4], shadow: [0x6620c7,0xde8bff],
  gold: [0xff8523,0xffdf55], holy: [0xffbb33,0xfff4b4], heal: [0x04ba9a,0x79ffb5],
}
const fract = (x: number) => x - Math.floor(x)
const saturate = (x: number) => min(1,max(0,x))

// A narrow white cut inside a coloured edge, not a second particle system.
function filament(b: Brush, start: Vector3, end: Vector3, radius: number, color: number) {
  b.stroke(start,end,radius,radius*.7,color,.66)
  b.stroke(start,end,radius*.36,radius*.24,white)
}

function bolt(b: Brush, start: Vector3, end: Vector3, seed: number, width: number, color: number) {
  let prev=start
  for (let j=1;j<=9;j++) {
    const u=j/9, bend=sin(PI*u)*width*4
    const next=b.point().lerpVectors(start,end,u)
      .addScaledVector(b.right,sin(j*11+seed)*bend).addScaledVector(b.up,cos(j*18+seed)*bend*.5)
    filament(b,prev,next,width,color)
    if (j===4 || j===6) b.stroke(next,b.screen(next,(j===4 ? -1 : 1)*width*7,-width*6),width*.65,0,color)
    prev=next
  }
}

function flight(b: Brush, spell: Spell, from: Vector3, to: Vector3, t: number, color: number, light: number, size: number) {
  const axis=b.point().subVectors(to,from).normalize()
  const side=b.point().crossVectors(axis,b.view).normalize()
  const head=b.point().lerpVectors(from,to,t)
  head.y+=sin(t*PI)*.24
  if (spell==='beam') {
    // The light ray is continuous and follows the live wand socket.
    b.stroke(from,to,.09,.16,color,.22)
    filament(b,from,to,.036,light)
    for (let lane=0;lane<2;lane++) {
      let prev=from
      for (let j=1;j<=22;j++) {
        const u=j/22, a=u*tau*2.5+lane*PI-t*10
        const next=b.point().lerpVectors(from,to,u).addScaledVector(side,sin(PI*u)*sin(a)*.11)
        b.stroke(prev,next,.009,.009,color,.86)
        prev=next
      }
    }
    b.disc(to,.4,light,.68); b.star(to,.3,white); b.star(from,.15,light)
    return
  }
  if (spell==='arrow' || spell==='lance') {
    const arrow=spell==='arrow', length=arrow ? .54 : .74
    const count=arrow && color!==shades.lightning[0] ? 2 : 1
    for (let j=0;j<count;j++) {
      const tip=b.point().copy(head).addScaledVector(side,(j ? 1 : -1)*(count-1)*.14*sin(PI*t))
      const tail=b.point().copy(tip).addScaledVector(axis,-length)
      const neck=b.point().copy(tip).addScaledVector(axis,-.19)
      if (arrow) {
        filament(b,tail,neck,.024,light)
        for (const sign of sides) {
          const fin=b.point().copy(tail).addScaledVector(side,sign*.066).addScaledVector(axis,-.06)
          b.triangle(fin,tail,b.point().copy(tail).addScaledVector(axis,.13),color,1,light)
        }
        if (count===1) bolt(b,tail,tip,Math.floor(t*9),.015,color)
      }
      for (const sign of sides) {
        const wing=b.point().copy(neck).addScaledVector(side,sign*(arrow ? .09 : .12))
        b.triangle(wing,neck,tip,sign>0 ? color : light,1,white)
        if (!arrow) b.triangle(wing,neck,tail,sign>0 ? light : color,1,color,.25)
        b.stroke(wing,b.point().copy(tail).addScaledVector(side,sign*.13),.016,0,light,.7)
      }
    }
    return
  }
  const fire=spell==='fireball', radius=(fire ? .175 : .14)*size
  b.disc(head,radius*2.45,color,.76)
  for (let i=0;i<9;i++) {
    const a=2.4*i+t*6, lag=.34+.65*fract(i*.618+t*1.7)
    const root=b.point().copy(head).addScaledVector(side,sin(a)*radius*.84)
    const tail=b.point().copy(root).addScaledVector(axis,-lag*size).addScaledVector(side,cos(a)*radius)
    tail.y+=fire ? .21*lag : 0
    const joint=b.point().lerpVectors(root,tail,.47).addScaledVector(side,sin(a*3)*.07)
    b.stroke(root,joint,radius*.43,.038,i%2 ? light : color,.97,color,.74)
    b.stroke(joint,tail,.039,0,color,.75,color,.08)
    if (!(i%3)) b.star(tail,.034,light)
  }
  b.disc(head,radius,color,1,false,.95)
  b.disc(head,radius*.83,white,1,false,.55)
  if (spell==='spark') {
    for (let i=0;i<3;i++) bolt(b,head,b.screen(head,cos(i*2.1+t*5)*.32,sin(i*2.1+t*5)*.32),Math.floor(t*12)+i,.016,light)
  } else if (spell==='pulse' || spell==='orb') {
    b.ring(head,.24,.028,light,.92,t*4,5,t*4)
    b.ring(head,.21,.019,white,.84,t*-5,4,-t*4)
  } else b.star(head,radius*.81,white)
}

const sides = [-1,1]
function fragments(b: Brush, o: Vector3, t: number, radius: number, color: number, light: number, count=15) {
  for (let i=0;i<count;i++) {
    const a=i*2.4, r=radius*(.21+.79*fract(i*.37))*pow(t,.57)
    const p=b.offset(o,r*cos(a),sin(t*PI)*(.24+.93*fract(i*.73)),r*sin(a))
    const tail=b.point().lerpVectors(o,p,.56+.32*t)
    b.stroke(p,tail,.012+.025*fract(i*.61),0,i%3 ? color : light,.91,color,.18)
    if (i%4===0) b.star(p,.056,white)
  }
}

function melee(b: Brush, spell: Spell, o: Vector3, t: number, color: number, light: number) {
  const u=1-pow(1-t,3)
  if (spell==='punch') {
    const flash = max(0, 1 - t * 1.45)
    b.ring(o, .22 + .78 * u, .062 * (1 - t * .55), 0xffe49c, .96)
    b.ring(o, .14 + .48 * u, .036 * (1 - t * .45), white, .92)
    if (flash > 0) {
      b.disc(o, .34 * (1 - t * .6), 0xffb84d, .72 * flash)
      b.star(o, .52 * (1 - t * .55), white, .95 * flash)
    }
    for (let i=0;i<11;i++) {
      const a=i*tau/11+.18, r=.46+.62*fract(i*.381)
      const p=b.screen(o,cos(a)*u*r,sin(a)*u*r), q=b.screen(o,cos(a)*t*.28,sin(a)*t*.28)
      b.stroke(q,p,.092,0,0xffc966,.95,white,.85)
      b.stroke(q,p,.042,0,white,.98)
    }
    fragments(b,o,t,.95,0xffb84d,white,12)
    return
  }
  if (spell==='sword' || spell==='reap') {
    const sign=spell==='reap' ? 1 : -1
    for (let j=0;j<2;j++) {
      let prev=o, last=0
      for (let i=0;i<=26;i++) {
        const v=i/26, a=(v-.5)*2.65+(u-.6)*1.8-j*.27, w=sin(v*PI)*(j ? .033 : .12)
        const p=b.screen(o,sin(a)*.98,sign*(.39*sin(a)+.43*cos(a)-.23+j*.17))
        p.z+=.14*cos(a)
        if (i) {
          b.stroke(prev,p,last,w,color,.86,light,.94)
          b.stroke(prev,p,last*.32,w*.32,white)
        }
        prev=p; last=w
      }
    }
  } else if (spell==='bash') {
    const r=.26+.19*u
    let prev=b.screen(o,0,r)
    for (let i=1;i<=6;i++) {
      const a=i*tau/6, p=b.screen(o,sin(a)*r,cos(a)*r*(i===3 ? 1.28 : 1))
      b.triangle(prev,p,o,color,.65,light,.08); filament(b,prev,p,.03,light); prev=p
    }
    b.star(o,r*.78,white)
  } else {
    for (let i=-1;i<=1;i++) {
      const root=b.screen(o,i*.15,-.46), tip=b.screen(o,i*.26,(i ? .54 : .85)*u)
      const neck=b.point().lerpVectors(root,tip,.75)
      b.stroke(root,neck,.07,.031,color,.15,light,1)
      b.stroke(neck,tip,.089,0,light,1,white)
    }
    b.ring(o,.65*u,.036,light,.87)
  }
  fragments(b,o,t,.85,color,light,9)
}

export function drawSpell(b: Brush, spell: Spell, palette: string, t: number, o: Vector3, from?: Vector3, size=1) {
  const ramp=shades[palette] ?? shades.arcane, color=ramp[0], light=ramp[1]
  if (from) return flight(b,spell,from,o,t,color,light,size)
  const u=saturate((t-.395)/.605), r=pow(u,.58)
  switch (spell) {
    case 'punch': case 'bash': case 'reap': case 'sword': case 'tines':
      return melee(b,spell,o,t,color,light)
    case 'eclipse': case 'shade': {
      const c=b.offset(o,0,.62,0), radius=.15+.41*sin(t*1.75)
      b.disc(c,radius*1.6,color,.74); b.disc(c,radius,0x120621,1,false,1)
      for (let i=0;i<3;i++) {
        const a=t*5+i*tau/3
        b.ring(c,radius+.025,.053,i ? color : light,.92,a,1.88,1.2)
        const p=b.screen(c,cos(a)*radius,sin(a)*radius)
        if (spell==='shade') b.stroke(p,b.screen(p,.14*sin(a),.3+.33*t),.105,0,color,.92,light,.07)
        else b.star(p,.09,white)
      }
      break
    }
    case 'stars': case 'meteor': {
      const meteor=spell==='meteor'
      for (let i=0;i<(meteor ? 1 : 7);i++) {
        const v=saturate((t-i*.045)/.395), a=i*2.4, d=i ? .84 : 0
        if (v===0 || v===1) continue
        const p=b.offset(o,d*cos(a)+1.2*(1-v),3.25*(1-v),d*sin(a))
        const tail=b.offset(p,.66,1.72,.12)
        b.stroke(p,tail,meteor ? .29 : .08,0,color,.89,color,0)
        b.stroke(p,tail,meteor ? .15 : .025,0,light,1,color,.05)
        b.disc(p,meteor ? .39 : .16,color,1,false,.46)
        b.star(p,meteor ? .32 : .17,white)
        if (meteor) fragments(b,p,v,.62,color,light,9)
      }
      if (u>0) b.ring(o,r*1.33,.094*(1-u),light,.95)
      break
    }
    case 'cinders': case 'frost': case 'wave': case 'plasma': case 'flare': case 'rupture': {
      const v=spell==='cinders'||spell==='frost' ? u : t
      if (!v) break
      const reach=spell==='wave' || spell==='flare' ? 1 : 1.48
      if (spell==='rupture') {
        const c=b.offset(o,0,.52,0)
        b.disc(c,1.15*(1-v),0x310844,.94); b.star(c,.68*(1-v),light)
      } else {
        b.ring(o,reach*pow(v,.55),.09*(1-v),light,.91,0,tau,spell==='plasma' ? .52 : 0)
        fragments(b,o,v,reach,color,light,21)
        if (spell==='frost') for (let i=0;i<12;i++) {
          const a=i*tau/12, p=b.offset(o,cos(a)*r,0,sin(a)*r)
          b.stroke(p,b.offset(p,.26*cos(a),(.48+.24*sin(i*7))*sin(PI*v),.26*sin(a)),.12,0,color,.88,white)
        }
      }
      break
    }
    case 'vortex': case 'storm': {
      for (let i=0;i<4;i++) {
        const a=i*1.56+t*6, h=spell==='storm' ? 2.12+.11*i : (i-1.5)*.27
        const c=b.offset(o,0,h,0)
        b.ring(c,.52+.11*i,.07,color,.73,a,3.8,.24)
        b.star(b.offset(c,cos(a)*(.52+.11*i),0,sin(a)*(.52+.11*i)),.12,light)
      }
      break
    }
    case 'bolt': {
      const p=b.offset(o,.25,2.52,0)
      if (t<.29) { b.star(p,t*.65,white); break }
      bolt(b,p,o,Math.floor(t*12),.065,light)
      bolt(b,b.offset(p,-.63,0,0),o,13,.033,color)
      if (u) fragments(b,o,u,1,color,light)
      break
    }
    case 'rally': case 'moon': case 'heal': case 'dawn': case 'pillar': {
      const center=spell==='dawn' ? b.offset(o,0,.78,0) : o
      const radius=spell==='heal' ? .32 : .54
      if (spell==='moon') {
        for (let i=0;i<3;i++) b.ring(center,radius+i*.04,.036,i===1 ? 0x9feaff : light,.92,t*3+i*2,4.7,i*.91)
        b.disc(center,radius,0x56b5ff,.2)
      } else if (spell==='heal' || spell==='dawn') {
        const s=spell==='heal' ? .14 : .27
        b.disc(center,s*2.4,0x38f8b4,.62)
        b.stroke(b.screen(center,-s,0),b.screen(center,s,0),s*.27,s*.27,white)
        b.stroke(b.screen(center,0,-s),b.screen(center,0,s),s*.27,s*.27,white)
      }
      for (let i=0;i<7;i++) {
        const a=i*tau/7+t*2, v=fract(t*1.3+i*.37), h=spell==='pillar' ? 2.28 : .95
        const p=b.offset(center,radius*cos(a),v*h-.37,radius*sin(a))
        if (spell==='rally') {
          for (const side of sides) b.stroke(p,b.screen(p,side*.13,-.14),.036,.012,light)
        } else {
          b.stroke(p,b.offset(p,0,-v*h,0),.038,0,color,.72,light,0)
          b.star(p,.09*sin(PI*v),light)
        }
      }
      break
    }
    case 'shower': case 'fanfare': case 'blessing': {
      const coins=spell==='shower', radius=coins ? .68 : 1.42
      for (let i=0;i<12;i++) {
        const a=i*tau/12+t*.51, v=fract(t*1.2+i*.618)
        const p=b.offset(o,radius*cos(a),coins ? 1.4*(1-v)-.19 : .06,radius*sin(a))
        if (coins) {
          const w=.026+.048*Math.abs(cos(t*13+i))
          b.stroke(b.screen(p,0,-.083),b.screen(p,0,.083),w,w,color)
          b.stroke(b.screen(p,0,-.056),b.screen(p,0,.056),w*.72,w*.72,light)
          if (!(i%3)) b.star(p,.095,white)
        } else {
          b.star(p,.07+.051*sin(v*PI),light)
          if (spell==='fanfare') b.stroke(p,b.offset(p,.26*cos(a),.34,.26*sin(a)),.061,0,color)
        }
      }
      b.ring(o,radius,.032,light,.89,t*2)
      b.ring(o,radius*.88,.013,color,.74,-t*3)
      break
    }
    case 'nova': b.star(o,.72*(1-t),light); fragments(b,o,t,1.04,color,light,17); break
    case 'crit': b.star(o,.53*(1-t),white); fragments(b,o,t,.69,color,light,8); break
  }
}
