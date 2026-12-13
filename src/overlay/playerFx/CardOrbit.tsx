import { raidCardHeight, raidCardWidth } from '../raidCardLayout'
import type { CardAuraMode } from '../CardFlames'
import type { Brush } from './Brush'
import { StrokeLayer } from './StrokeLayer'

const { sin, floor } = Math
const w=raidCardWidth+.034, h=raidCardHeight+.034, perimeter=2*(w+h)
const pigments = {
  fire: [0xff3511,0xffcb36], arrows: [0x1397df,0x88fcff], ice: [0x338bff,0xd4fcff],
  holy: [0xf6890b,0xffec83], shadow: [0x7724d3,0xf19bff], slash: [0xd61e59,0xffbc8d],
  lightning: [0x9d58f6,0xf6ff67], water: [0x026bff,0x53ffed], ink: [0x120e1c,0xeee9e2],
}
const fract = (x: number) => x-floor(x)

// Local XY follows the four physical card edges. Lift flames on +Z rather
// than expanding a flat sprite into the neighbouring seats and HP strips.
function rail(b: Brush, phase: number, out=0, z=.047) {
  const d=fract(phase)*perimeter
  if (d<w) return b.point(d-w/2,h/2+out,z)
  if (d<w+h) return b.point(w/2+out,h/2-(d-w),z)
  if (d<2*w+h) return b.point(w/2-(d-w-h),-h/2-out,z)
  return b.point(-w/2-out,-h/2+(d-2*w-h),z)
}

function tongues(b: Brush, t: number, intensity: number) {
  for (let i=0;i<36;i++) {
    const u=i/36, v=fract(t*.98+i*.618), gust=sin(t*5-i*1.41)
    const lift=(.24+.19*gust+.16*sin(i*2.7+t*8)+.19)*intensity
    const root=rail(b,u), waist=rail(b,u+.009*gust,.041,.046+lift*.48)
    const tip=rail(b,u+.014+.008*sin(t*7+i),.069,.058+lift)
    b.stroke(root,waist,.124,.071,0xf41c09,.9,0xff6410,.94)
    b.stroke(waist,tip,.074,0,0xff6210,.94,0xff1a09,.24)
    b.stroke(root,waist,.067,.039,0xfff9ad,1,0xffba24,.98)
    b.stroke(waist,b.point().lerpVectors(waist,tip,.54),.042,0,0xffb312)
    if (!(i%3)) {
      const spark=rail(b,u+.031*v,.071,.21+v*.63)
      b.stroke(spark,rail(b,u+.031*v,.071,.11+v*.63),.027,0,0xffce53,1-v)
    }
  }
}

export function CardOrbit({ mode, seed, intensity, reducedMotion, until }: {
  mode: CardAuraMode | 'water' | 'ink'; seed: number; intensity: number; reducedMotion: boolean; until: number
}) {
  return <StrokeLayer name={'Player orbit '+mode} order={23} triangles={580} draw={(b,now) => {
    if (now>=until) return
    const t=(reducedMotion ? 0 : now*.001)+seed*.131
    const palette=pigments[mode], color=palette[0], light=palette[1]
    b.opacity=Math.min(1,intensity)
    for (let j=0;j<4;j++) {
      const start=(j%2 ? w : 0)+(j>=2 ? w+h : 0), length=j%2 ? h : w
      const a=rail(b,start/perimeter), end=rail(b,(start+length)/perimeter)
      b.stroke(a,end,.061,.061,color,.39); b.stroke(a,end,.025,.025,light,.87)
    }
    if (mode==='fire') tongues(b,t,intensity)
    for (let i=0;i<4;i++) {
      const phase=t*.29+i*.25, head=rail(b,phase,.03,.095)
      let prev=head
      for (let j=1;j<=9;j++) {
        const p=rail(b,phase-j*.011,.03,.095+.04*sin(j*.46))
        b.stroke(prev,p,.043*(10-j)/9,.043*(9-j)/9,light,1-j*.09,color,.82-j*.09)
        prev=p
      }
      if (mode==='arrows' || mode==='slash' || mode==='ink') {
        b.stroke(head,rail(b,phase+.032,.03,.095),.112,0,mode==='ink' ? color : light)
        if (mode==='arrows') b.stroke(rail(b,phase-.044,.03,.095),head,.023,.023,0xffffff)
      } else if (mode==='ice' || mode==='holy') {
        b.star(head,.15,0xffffff)
        if (mode==='ice') b.stroke(head,rail(b,phase,.06,.36),.076,0,color,1,light)
      } else if (mode==='lightning') {
        const knee=rail(b,phase+.017,.083,.22)
        b.stroke(head,knee,.032,.026,light); b.stroke(knee,rail(b,phase+.039,.02,.08),.026,0,light)
      } else if (mode==='fire') b.star(head,.09,0xfff5ab)
      else {
        b.disc(head,.138,color,.96); b.disc(head,.066,light,1,false,.86)
        if (mode==='shadow') b.disc(b.screen(head,.022,.012),.057,0x270737,1,false,1)
      }
    }
  }} />
}
