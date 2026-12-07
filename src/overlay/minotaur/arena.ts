import { Surface, tau, type Vec } from './geometry'

export const floorX=3.72, floorZ=4.66
type Pad = {position:Vec; rotation:Vec; scale:number}
function colour(a:number,b:number,t:number) {
  t=Math.max(0,Math.min(1,t))
  const c=(k:number)=>Math.round(((a>>k)&255)*(1-t)+((b>>k)&255)*t)
  return c(16)<<16|c(8)<<8|c(0)
}
export function buildDesert(pads:ReadonlyArray<Pad>){
  const s=new Surface()
  let state=674
  const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
  function clearance(x:number,z:number){
    let gap=10
    for(const pad of pads){
      const dx=x-pad.position[0],dz=z-pad.position[2],a=pad.rotation[2]
      const u=Math.abs(dx*Math.cos(a)-dz*Math.sin(a))-pad.scale*.95
      const v=Math.abs(dx*Math.sin(a)+dz*Math.cos(a))-pad.scale*1.30
      gap=Math.min(gap,Math.max(u,v))
    }
    return gap
  }
  const boundary=(a:number)=>1+.012*Math.sin(5*a+.8)+.009*Math.cos(12*a)+.005*Math.sin(19*a+.6)
  function terrain(x:number,z:number,gap:number) {
    // Deeper ripples on the outer dune; the playable surface stays below all twelve cards.
    const exposure=Math.min(1,Math.max(0,gap*2))
    const wind=x*2.7+z*1.4+.68*Math.sin(z*1.7+x*.29)
    const outer=Math.max(0,Math.hypot(x/floorX,z/floorZ)-.72)
    return -.097+exposure*(.012*Math.sin(wind*4.3)+outer*.21*Math.sin(z*1.65+x*.31)) 
  }
  // Sample a triangular grid rather than producing visible concentric courses.
  for(let row=-89;row<=89;row++)for(let col=-70;col<=70;col++){
    const x=(col+.5*(row&1)+.14*(rand()-.5))*.061,z=(row+.14*(rand()-.5))*.054
    const a=Math.atan2(x/floorX,z/floorZ),r=Math.hypot(x/floorX,z/floorZ)
    if(r>boundary(a))continue
    const gap=clearance(x,z),y=terrain(x,z,gap)
    const ripple=x*11.6+z*6.02+2.9*Math.sin(z*1.7+x*.29)
    const light=.44+.16*Math.sin(.94*x+.39*z)+.10*Math.sin(x*2.1-z*.79)+.13*Math.sin(ripple)+.065*rand()
    s.dot([x,y,z],[y-terrain(x+.06,z,gap),.06,y-terrain(x,z+.06,gap)],.050,
      colour(0xa18b69,0xd4bea0,light),1,.25)
  }
  // Exposed, broken sandstone strata around the cut bank.
  for(let i=0;i<470;i++){
    const a=i/470*tau,b=boundary(a)
    for(let j=0;j<9;j++){
      const v=j/8,bed=Math.sin(a*6.5+.7)*.055+Math.cos(a*17)*.018
      const r=b-.027*v + .003*Math.sin(a*102+j*2)
      const x=floorX*r*Math.sin(a),z=floorZ*r*Math.cos(a)
      const y=terrain(x,z,clearance(x,z))-.345*v
      s.dot([x,y,z],[Math.sin(a),.28,Math.cos(a)],.052,
        colour(0x7d5842,0xb89168,.46+.25*Math.cos(v*20+bed*18)+.14*rand()),1,.38,1)
    }
  }
  function boulder(x:number,z:number,rx:number,rz:number,h:number,twist:number){
    const cy=terrain(x,z,clearance(x,z))-.012
    const phase=rand()*tau, dark=rand()>.42?0x685748:0x635548, pale=rand()>.4?0xb49b7d:0xa99c87
    const facets=7,sector=tau/facets
    const faceAngle=(a:number)=>Math.round((a+phase)/sector)*sector-phase
    function point(v:number,a:number):Vec {
      const t=a+twist
      const facet=Math.cos(sector*.5)/Math.cos(a-faceAngle(a))*(1+.075*Math.cos(3*a+phase*.6))
      const ring=(1-.17*v-.12*v*v-.10*Math.min(1,Math.max(0,(v-.70)/.16)))*facet*(1+.023*Math.sin(17*v+a*2))
      const lift=h*v*(1+.055*Math.sin(3*a+phase))
      return [x+rx*ring*Math.sin(t)+rx*.16*v,cy+lift,z+rz*ring*Math.cos(t)]
    }
    const rows=Math.max(3,Math.ceil(h/.046)),n=Math.max(12,Math.ceil(tau*(rx+rz)*.5/.047))
    for(let j=0;j<=rows;j++)for(let i=0;i<n;i++){
      const v=j/rows,a=(i+(j%2)*.5)*tau/n, p=point(v,a)
      const bedding=.14*Math.sin(16*v+1.6*Math.sin(a+phase))
      const ironBand=v+.066*Math.sin(a*2+phase)>.36 && v+.066*Math.sin(a*2+phase)<.465
      const stone=.49+bedding+.12*Math.cos(faceAngle(a)*2.8+phase)+.10*rand()-(ironBand?.36:0)
      s.dot(p,[Math.sin(faceAngle(a)+twist)/rx,.18,Math.cos(faceAngle(a)+twist)/rz],.047,colour(dark,pale,stone),1,.45,1)
    }
    const center=point(1,0);center[0]=x+.16*rx;center[1]=cy+h*1.06;center[2]=z
    const topRows=Math.max(3,Math.ceil(Math.max(rx,rz)*.55/.044))
    for(let j=0;j<=topRows;j++){
      const w=j/topRows,topN=Math.max(1,Math.ceil(n*.55*w))
      for(let i=0;i<topN;i++){
        const a=tau*(i+.44*(j&1))/topN,p=point(1,a)
        s.dot([center[0]+(p[0]-center[0])*w,center[1]+(p[1]-center[1])*w,center[2]+(p[2]-center[2])*w],[.08,1,-.04],
          .046,colour(dark,pale,.61+.12*Math.sin(a*3+phase)+.15*rand()),1,.36,1)
      }
    }
  }
  // Two eroded outcrops frame the boss; all high scenery stays behind the formation.
  for(const [x,z,rx,rz,h,angle] of [
    [-2.04,-2.58,.81,.56,.45,.4],[-1.95,-2.73,.54,.42,.71,.65],[-2.63,-1.92,.47,.42,.28,.84],
    [-1.52,-3.12,.47,.39,.29,.12],[2.12,-2.69,.75,.49,.43,.70],[2.43,-2.39,.49,.43,.62,.58],
    [1.73,-3.26,.53,.42,.28,.14],[.52,-3.76,.46,.31,.16,.29],[-.65,-3.79,.43,.26,.12,.17]
  ])boulder(x,z,rx,rz,h,angle)
  for(let i=0;i<96;i++){
    const a=rand()*tau,r=.65+rand()*.32,x=floorX*r*Math.sin(a),z=floorZ*r*Math.cos(a)
    if(clearance(x,z)<.18)continue
    const m=.033+rand()**2*.12
    s.shape=1
    s.oval([x,terrain(x,z,1)+m*.2,z],[m,m*(.33+.32*rand()),m*(.61+.56*rand())],
      colour(0x816950,0xbd9e76,rand()),Math.max(.024,m*.37))
  }
  s.shape=0
  for(let group=0;group<44;group++){
    const a=rand()*tau,r=.82+.135*rand(),x=floorX*r*Math.sin(a),z=floorZ*r*Math.cos(a)
    if(clearance(x,z)<.20)continue
    const base=terrain(x,z,1)
    for(let blade=0;blade<9;blade++){
      const dx=(rand()-.37)*.13,dz=(rand()-.5)*.11,h=.05+.13*rand()
      const pigment=colour(0x8c734b,0xc0ad73,rand())
      s.tube(t=>[x+dx*t,base+h*t-.035*t*t,z+dz*t],t=>.010*(1-t)+.003,pigment,.021)
    }
  }
  return s.finish(1)
}
