import { partyTracks } from './partyModels.mjs'
import { encounterTrack } from './encounters'
import { choreography, smooth, clamp, mix } from './movement.mjs'
import { lanterns } from './lantern'
import type { PartyBridge } from './PartyLayer'
import { party } from './simulation.mjs'
import { buildTerrain, glow, oval, project, type Beat, type Brush, type Run } from './terrain'

function motes(c:Brush, x:number, y:number, time:number, gold:boolean) {
  c.save(); c.globalCompositeOperation='lighter'
  const opacity=c.globalAlpha
  for(let i=0;i<18;i++) {
    const t=(i*.373+time*.00076)%1
    const px=x+Math.sin(31*i+t*3)*(9+t*42), py=y-t*(64+i%5*7)
    c.globalAlpha=opacity*Math.sin(t*Math.PI)
    glow(c,px,py,8,gold?'#ff8b29ad':'#48ddffbb')
    oval(c,gold?'#fff5b4':'#83ffef',px,py,1+Math.abs(Math.cos(i+t*13))*2,3)
  }
  c.restore()
}

export function createPainter(canvas:HTMLCanvasElement, foreground:HTMLCanvasElement,run:Run,bridge:PartyBridge,compact = false) {
  const sample=partyTracks(run), move=choreography(run), encounter=encounterTrack(run)
  const c=canvas.getContext('2d')!, fx=foreground.getContext('2d')!
  const {image,ox,oy,tiles}=buildTerrain(run), light=lanterns(tiles,bridge,compact)
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
  const contacts=run.events.filter(e=>e.kind==='hurt'||e.kind==='strike')
  return (e:Beat,ms:number)=>{
    const t=clamp((ms-e.start)/(e.end-e.start)), clock=reduce?0:ms
    const room=run.rooms[e.room], from=run.rooms[e.from]
    const a=project(from.x,from.y), b=project(room.x,room.y)
    const u=smooth(t), centerX=mix(a.x,b.x,u), centerY=mix(a.y,b.y,u)
    const world=bridge.world=encounter(e,ms,centerX,centerY,reduce)
    const {units,chest}=world
    // Keep the opened chest inside the broadcast crop on the return walk.
    // Move the entire projection, including the feet and lamps, not the prop.
    const trailing=chest && chest.room!==e.room
    const panX=trailing ? 108*smooth((chest.x-125)/210)*chest.opacity : 0
    const panY=trailing ? Math.sign(chest.y)*42*smooth((Math.abs(chest.y)-50)/85)*chest.opacity : 0
    const x=centerX+panX,y=centerY+panY
    if(chest) {chest.x-=panX;chest.y-=panY}
    for(const ctx of [c,fx]) {
      const s=ctx.canvas.width/800
      ctx.setTransform(s,0,0,s,400*s,246*s)
      ctx.clearRect(-400,-246,800,480)
    }
    c.imageSmoothingEnabled=false
    c.drawImage(image,-ox-x,-oy-y)
    const roster = run.roster ?? party
    const positions=roster.map((_m,i)=>move(sample(i,e,ms),i,e,ms,reduce))
    const alive=positions.filter(p=>p.visible)
    // As the front line falls, close the gap rather than attacking the last lamp from darkness.
    const advance=positions.reduce((lead:number,p)=>Math.min(lead,p.visible?p.x:0),0)
    const forward=alive.reduce((lead:number,p)=>Math.max(lead,p.x),advance)
    for (const p of positions) {p.x-=panX;p.y-=panY}
    for (const p of units) {
      p.x+=Math.min(0,forward)*.72-panX
      p.y-=panY
      const victim=positions[p.victim]
      if(victim){
        p.x=mix(p.x,victim.x+(world.kind==='boss'?57:32),p.leap*.9)
        p.y=mix(p.y,victim.y-5,p.leap*.9)
      }
      if(p.show) oval(c,'#06020abf',p.x,p.y,44*p.scale,17*p.scale)
    }
    bridge.frame=positions.map((p,i)=>{
      const target=units[p.target]
      const tag=bridge.tags[i]
      if(tag){
        tag.hidden=!p.visible
        tag.style.left=`${(400+p.x)/8}%`
        tag.style.top=`${(251+p.y)/4.8}%`
      }
      if(p.visible) oval(c,'#04030bbb',p.x,p.y-2,18,6)
      return {...p,targetX:target?.x??78,targetY:target?.y??0}
    })
    bridge.render?.()
    if (chest && chest.show>0 && chest.opacity>0) {
      c.save();fx.save()
      c.globalAlpha=fx.globalAlpha=chest.opacity
      oval(c,'#14080bcc',chest.x,chest.y,53*chest.show,17*chest.show)
      glow(c,chest.x,chest.y-12,(65+chest.lid*31)*chest.show,'#ffa33e9b')
      if(e.kind==='loot') {
        glow(fx,chest.x,chest.y-28,42,'#ffb537b7')
        motes(fx,chest.x,chest.y-26,clock,true)
      }
      c.restore();fx.restore()
    }
    if(e.kind==='heal') {
      glow(c,62,0,100,'#0affd289');oval(c,'#254359',62,0,36,18);oval(c,'#64f8db',62,-4,34,14)
      oval(c,'#238ab0',62,-5,28,10);motes(fx,62,-8,clock,false)
    }
    light(c,fx,x,y,clock)
    // Lasting impact feedback is independent of the next creature's deadline.
    for(const hit of contacts) {
      const age=ms-hit.start
      if(age<0) break
      if(age>410 || hit.room!==e.room) continue
      const hurt=hit.kind==='hurt', hero=positions[hit.actor], foe=units[hit.unit]
      if(!foe) continue
      const tx=hurt?hero.x:foe.x,ty=hurt?hero.y-34:foe.y-foe.lift-foe.scale*30
      const color=hurt?'#ff8282':(roster[hit.actor]?.color ?? '#dcabff')
      const f=age/410
      fx.save();fx.globalAlpha=1-smooth(f)
      if(!reduce && age<165) {
        const tip=bridge.lamps[hit.actor]
        if(!hurt && tip) {
          fx.strokeStyle=color;fx.lineWidth=2;fx.beginPath()
          fx.moveTo(tip.x*99,tip.z*51.4-tip.y*84.6-6);fx.quadraticCurveTo((tx+hero.x)/2,ty-35,tx,ty);fx.stroke()
        }
        glow(fx,tx,ty,37,color+'b5')
      }
      fx.textAlign='center';fx.font='bold 17px system-ui';fx.lineWidth=4;fx.strokeStyle='#120e21';fx.fillStyle=color
      const text=`−${hit.amount}`, top=ty-(hurt?51:31)-(reduce?0:f*24)
      fx.strokeText(text,tx,top);fx.fillText(text,tx,top);fx.restore()
    }
    if(e.kind==='win') motes(fx,84,-20,clock,true)
  }
}
