import { Surface, tau, type Vec } from './geometry'

export const floorX=3.72, floorZ=4.66
const brass=0xad7649, patina=0x456964, basalt=[0x44434a,0x47474a,0x3e4148,0x4d4a47,0x41494b]
export function buildLabyrinth(pads:ReadonlyArray<{position:Vec;rotation:Vec;scale:number}>){
  const s=new Surface()
  function ground(t:number,r:number,y:number):Vec{return [floorX*r*Math.sin(t),y,floorZ*r*Math.cos(t)]}
  // Stagger the joints between courses. The bronze labyrinth has open gates between adjacent rings.
  for(let row=0;row<64;row++){
    const r=(row+.5)/64, samples=Math.max(8,Math.ceil(tau*4.25*r/.067)), course=Math.floor(r*10)
    const blocks=4+course*3
    for(let i=0;i<samples;i++){
      const angle=tau*(i+.48*(row%2))/samples
      const tile=(angle/tau*blocks+course*.43)%blocks
      const sector=Math.floor(tile), groove=r*10%1, gap=Math.min(tile%1,1-tile%1)
      const maze=course>=2&&course<=8&&((groove<.13&&(sector+course)%5!==0)||(gap<.042&&(sector+course*2)%4===0))
      const colour=maze?brass:groove<.065||gap<.030?0x2d3034:basalt[(sector*7+course*11)%basalt.length]
      s.dot(ground(angle,r,-.105),[0,1,0],.061,colour,.97+.03*Math.sin(r*80+angle*7),.20)
    }
  }
  for(let i=0;i<370;i++){
    const a=tau*i/370
    for(let row=0;row<=6;row++){
      const rim=row===0||row===6, trim=i%31<=2
      s.dot(ground(a,1-.013*(row/6),-.108-.064*row),[Math.sin(a)/floorX,0,Math.cos(a)/floorZ],.067,
        trim?brass:rim?0x716056:basalt[Math.floor(i/7)%basalt.length])
    }
  }
  // Gate, fluted columns and their stepped bases lie wholly behind the player formation.
  for(const sign of [-1,1]){
    const x=sign*1.55,z=-3.27
    s.tube(t=>[x,-.095+.22*t,z],()=>.355,basalt[2],.052)
    s.tube(t=>[x,.10+.13*t,z],()=>.310,brass,.044)
    for(let i=0;i<9;i++){
      const a=i*tau/9,h=.72+.31*(.5+.5*Math.sin(i*1.3+sign))
      s.tube(t=>[x+.148*Math.sin(a),.22+t*h,z+.148*Math.cos(a)],t=>.080*(1-.12*t),basalt[i%5],.046)
    }
    s.rod([sign*1.23,-.09,-3.56],[sign*1.23,1.04,-3.56],.065,brass,.047)
    const bx=sign*3.13,bz=-1.52
    s.tube(t=>[bx,-.08+.43*t,bz],t=>.15-.045*Math.sin(t*Math.PI),basalt[1],.047)
    s.tube(t=>[bx,.33+.17*t,bz],t=>.114+.105*t,brass,.039)
    for(let i=0;i<7;i++){
      const a=i*tau/7
      s.tube(t=>[bx+.086*Math.sin(a)*(1-t)+.029*t,.48+t*(.15+.09*Math.sin(i*5)),bz+.082*Math.cos(a)*(1-t)],
        t=>.053*(1-t)+.008,i%2?0xffba57:0xde7937,.031)
    }
  }
  for(let i=-5;i<=5;i++){
    const x=i*.225,top=1.19+.38*Math.sqrt(Math.max(0,1-(x/1.26)**2))
    s.rod([x,-.08,-3.62],[x,top,-3.62],.024,i%2?brass:patina,.037)
  }
  s.tube(t=>[1.23*Math.cos(Math.PI*t),1.04+.55*Math.sin(Math.PI*t),-3.61],()=>.043,brass,.039)
  s.rod([-1.23,.56,-3.59],[1.23,.56,-3.59],.028,brass,.04)
  s.tube(t=>[.24*Math.cos(t*tau),.91+.24*Math.sin(t*tau),-3.55],()=>.022,brass,.034)
  // Reuse the production pad transform so actual inventory card faces sit inside the copper rims.
  for(const pad of pads){
    const hw=.905*pad.scale, hl=1.253*pad.scale
    const a=pad.rotation[2],cos=Math.cos(a),sin=Math.sin(a)
    for(let iz=0;iz<=15;iz++)for(let ix=0;ix<=11;ix++){
      const x=hw*(2*ix/11-1),z=hl*(2*iz/15-1),edge=ix===0||ix===11||iz===0||iz===15
      s.dot([pad.position[0]+x*cos+z*sin,-.024,pad.position[2]-x*sin+z*cos],[0,1,0],.049,edge?brass:0x303439,1,.20)
    }
  }
  return s.finish(1)
}
