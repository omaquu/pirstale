import { radius, rangeAt, sightGrid, tilt, visibility } from './sight.mjs'
import { glow, type Brush } from './terrain'
import type { PartyBridge } from './PartyLayer'

const hues=['#ffad45','#72bcff','#ffc962']
const cosPitch=Math.sqrt(1-tilt*tilt)
// The ground is an existing 2D canvas, not a second WebGL scene. A low-res alpha lookup
// masks only the stonework; a black penumbra fades out to transparent OBS pixels.
export function lanterns(tiles:Map<number,unknown>,bridge:PartyBridge) {
  const field=document.createElement('canvas'), low=matchMedia('(max-width:740px)').matches
  const n=low?128:192, step=low?5:4
  field.width=800/step;field.height=480/step
  const brush=field.getContext('2d')!, data=brush.createImageData(field.width,field.height)
  const lamps=hues.map(hue=>({hue,cast:sightGrid(tiles,n),x:0,y:0,tip:0,enabled:false}))
  const values=new Float32Array(field.width*field.height)
  const gradient=new Float32Array(n)
  return (ground:Brush,fx:Brush,cx:number,cy:number,ms:number)=>{
    values.fill(0)
    for (let i=0;i<lamps.length;i++) {
      const p=bridge.frame[i], socket=bridge.lamps[i], light=lamps[i]
      light.enabled=p.visible && !!socket
      if (!light.enabled) continue
      const x=socket.x*99, y=socket.z*99-6/tilt
      light.x=x; light.y=y*tilt; light.tip=light.y-socket.y*99*cosPitch
      // Anchor occlusion at the walkable tile, even when a sword passes through a wall.
      const at=light.cast(cx+x,cy/tilt+y)
      if(!at[0]) light.cast(cx+p.x,(cy+p.y)/tilt)
      if(!at[0]) light.cast(cx,cy/tilt)
      for(let j=0;j<n;j++) gradient[j]=.36*at[j]+.24*(at[(j+n-1)%n]+at[(j+1)%n])+.08*(at[(j+n-2)%n]+at[(j+2)%n])
      const pulse=1+.016*Math.sin(ms*.007+i*2)+.012*Math.sin(ms*.017+i)
      const y0=Math.max(0,Math.floor((246+light.y-radius*tilt)/step)),y1=Math.min(field.height,(246+light.y+radius*tilt)/step)
      const x0=Math.max(0,Math.floor((400+x-radius)/step)),x1=Math.min(field.width,(400+x+radius)/step)
      for(let row=y0;row<y1;row++) {
        const dy=((row+.5)*step-246)/tilt-y
        for(let col=x0;col<x1;col++) {
          const dx=(col+.5)*step-400-x, d=Math.sqrt(dx*dx+dy*dy)
          if(d>=radius) continue
          const index=row*field.width+col
          const wall=rangeAt(gradient,Math.atan2(dy,dx))
          const amount=visibility(d/pulse,wall)
          values[index]+=amount*(1-values[index])
        }
      }
      ground.save(); ground.globalCompositeOperation='source-atop'; ground.translate(x,light.y); ground.scale(1,.63)
      glow(ground,0,0,202* pulse,light.hue+'72'); ground.restore()
      ground.save(); ground.globalCompositeOperation='source-atop';glow(ground,x,light.tip,91*pulse,light.hue+'36');ground.restore()
      fx.save();fx.globalCompositeOperation='lighter'
      glow(fx,x,light.tip,27*pulse,light.hue+'9a');glow(fx,x,light.tip,7,'#fff6b8eb')
      fx.restore()
    }
    for(let i=0;i<values.length;i++) data.data[i*4+3]=255*values[i]
    brush.putImageData(data,0,0)
    ground.save();ground.imageSmoothingEnabled=true
    ground.globalCompositeOperation='destination-in';ground.drawImage(field,-400,-246,800,480)
    ground.globalCompositeOperation='destination-over';ground.drawImage(field,-400,-246,800,480)
    ground.restore()
  }
}
