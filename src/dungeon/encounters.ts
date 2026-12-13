import { clamp, smooth } from './movement.mjs'
import { project, type Beat, type Run } from './terrain'
import type { Breed } from './brood'
import { chestRiseEnd, seaChestLid } from '../overlay/ikiTurso/cinematic.js'

const nests = {
  swarm:[[42,-12],[51,22],[72,-35],[83,0],[78,38],[111,-16],[115,23],[142,1]],
  mite:[[51,0],[104,-32],[103,32]], bat:[[55,-18],[115,23]], boss:[[93,1]],
}
export function encounterTrack(run:Run) {
  const rooms = run.rooms.map(room=>{
    const events=run.events.filter(e=>e.room===room.id)
    const enter=events.find(e=>e.kind==='encounter')
    const open=events.find(e=>e.kind==='open')
    const kind=room.kind as Breed
    const tracks=(nests[kind]??[]).map(([x,y],i)=>({x,y,
      bites:events.filter(e=>e.kind==='hurt' && e.unit===i),
      hits:events.filter(e=>e.hits.some(h=>h.unit===i)),
      death:events.find(e=>e.kind==='strike' && e.units[i]===0)?.start??Infinity,
    }))
    return {enter,open,kind,tracks,at:project(room.x,room.y)}
  })
  return (e:Beat,ms:number,cx:number,cy:number,reduce:boolean)=>{
    const {enter,open,kind,tracks,at}=rooms[e.room]
    const dx=at.x-cx,dy=at.y-cy
    const reveal=e.kind==='walk'?smooth(1-Math.hypot(dx,dy)/91):1
    const since=ms-(enter?.start??Infinity)
    const previous=rooms[e.from]
    const leaving=e.kind==='walk' && previous.open && ms>previous.open.end
    const backX=previous.at.x-cx,backY=previous.at.y-cy
    const chest= leaving ? {x:backX+74,y:backY+4,show:smooth(1-Math.hypot(backX,backY)/117),lid:seaChestLid(chestRiseEnd+1)} : open ? {x:dx+74,y:dy+4,show:reveal,lid:seaChestLid(chestRiseEnd+Math.max(0,ms-open.start-110)/1000)} : null
    const units=tracks.map(({x,y,bites,hits,death},i)=>{
      const bite=bites.find(b=>ms>=b.start-395 && ms<b.start+385)
      const age=bite?ms-bite.start:Infinity
      const hit=hits.find(b=>ms>=b.start && ms<b.start+335)
      const recoil=hit?(1-(ms-hit.start)/335)**2:0
      const dying=smooth((ms-death)/410)
      const approach=reduce?1:smooth((since+145-i*24)/590)
      const phase=i*3.7+(reduce?0:ms*(kind==='bat'?.016:.011))
      const leap=reduce?0:smooth(1-Math.abs(age)/260)
      const move=reduce?0:Math.sin(phase*.49)*(kind==='boss'?1.5:5)
      const size={swarm:.29,bat:.49,mite:.5,boss:1.04}[kind]
      const scale=size*(1-dying)*reveal
      const px=dx+x+(1-approach)*(18+i*1.5)+move+recoil*9+(age<0?6*Math.sin(clamp(-age/395)*Math.PI):0)
      const py=dy+y+move*.57
      return {x:px,y:py,scale,phase,fold:dying,lift:kind==='bat'?27+move:0,
        yaw:-1.13+move*.028, leap, victim:bite?.actor??-1,show:!!enter && scale>.015 && (ms<enter.start || e.kind!=='walk')}
    })
    return {units,chest,kind}
  }
}
export type World = ReturnType<ReturnType<typeof encounterTrack>>
