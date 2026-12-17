import { releaseMs } from '../overlay/playerBattlePose.js'
import { playerClips } from '../overlay/playerMotion.js'

export const clamp = x => Math.min(1,Math.max(0,x))
export const smooth = x => clamp(x)**2*(3-2*clamp(x))
export const mix = (a,b,t) => a+(b-a)*t
export const arc = (a,b) => Math.atan2(Math.sin(b-a),Math.cos(b-a))
const turn = (a,b,t) => a+arc(a,b)*smooth(t)
const rest = [[1,6],[-120,-10],[-59,43],[-42,-28],[-98,26],[-156,14]]
const baseYaw = [1.32, 1.04, 1.81, 1.18, 1.56, 1.12]
const walkDelay = [0, 125, 65, 95, 155, 190]
const marchOffsets = [1, -1, 0, 0.55, -0.55, -1.35]
const heading = (run,e) => {
  const a=run.rooms[e.from], b=run.rooms[e.room]
  return Math.atan2(b.x-b.y-a.x+a.y,b.x+b.y-a.x-a.y)
}

// A seek samples the same curve as normal playback. No accumulating angular error or full spins.
export function choreography(run) {
  const count = run.roster?.length || 3
  const legs=new Map(), strikes=Array.from({ length: count }, () => [])
  let walked=0
  run.events.forEach((e,i)=>{
    if(e.kind==='strike' && strikes[e.actor]) strikes[e.actor].push(e)
    if(e.kind!=='walk') return
    const before=run.events[i-1], after=run.events[i+1], direction=heading(run,e)
    const incoming=before.kind==='walk', outgoing=after?.kind==='walk'
    const enter=incoming?turn(heading(run,before),direction,.5):null
    const exit=outgoing?turn(direction,heading(run,after),.5):null
    legs.set(e,{direction,enter,exit,walked})
    walked+=e.end-e.start
  })
  return (pose,i,e,ms,reduce=false) => {
    const slot = i % rest.length
    const [px,py]=rest[slot], base=baseYaw[slot]
    let x=px, y=py, yaw=base, bank=0
    const leg=legs.get(e)
    if(leg){
      const dt=ms-e.start, remaining=e.end-ms, delay=walkDelay[slot]
      // Match formation changes to camera travel so feet do not slide backwards at a door.
      const travel=smooth(dt/(e.end-e.start))
      const march=4*travel*(1-travel)
      const dx=Math.sin(leg.direction), dy=Math.cos(leg.direction)
      // Preserve screen-space order; reverse who leads on the return trip instead of swapping through one another.
      const offset=marchOffsets[slot]*Math.sign(dx)*91
      x=mix(px,dx*offset,march)
      y=mix(py,dy*offset*.52,march)
      const start=leg.enter??base, end=leg.exit??base
      const a=leg.enter===null?(dt-delay*.62)/640:dt/370
      const b=leg.exit===null?(remaining-90+delay*.62)/640:remaining/370
      yaw=a<1?turn(start,leg.direction,a):turn(end,leg.direction,b)
      if(!reduce){
        bank=.047*(arc(start,leg.direction)*Math.sin(Math.PI*clamp(a))+arc(leg.direction,end)*Math.sin(Math.PI*clamp(b)))
        pose.walkAge=(leg.walked+dt)/1000+i*playerClips.walk/3
        pose.stride=smooth(Math.min(dt,remaining)/235)
      }
    } else if (e.kind==='win') yaw=turn(base,0,(ms-e.start)/600)
    const target=strikes[i].find(hit=>hit.room===e.room && ms>=hit.start-releaseMs && ms<hit.start+460)
    const pulse=target&&!reduce?Math.max(0,1-Math.abs(ms-target.start)/330)**2:0
    return {...pose,stride:leg?(pose.stride??0):0,x:x+pulse*13,y,yaw,bank,target:target?.unit??0}
  }
}
