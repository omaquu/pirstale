import { glow, oval, poly, type Brush } from './terrain'

const ink = '#100f21'
const bat = [
  '  ##                    ##  ',
  ' #v##                  ##v# ',
  '#vbb##   #        #   ##bbv#',
  '#bbvv##  ##      ##  ##vvbb#',
  '#bvvsv###bv######vb###vsvvb#',
  '#vsssvv#bvbbbbbbbbvb#vvsssv#',
  '#ss#ssv#vbbsbbbbssbv#vss#ss#',
  ' ## ##s#b#rr#bb#rr#b#s## ## ',
  '     ##bs#ww#ss#ww#sb##     ',
  '       #ss##ssss##ss#       ',
  '        #ssw####wss#        ',
  '         #sswrrwss#         ',
  '          ########          ',
]
function pixels(c: Brush, rows: string[], colors: Record<string,string>, unit: number) {
  rows.forEach((row, y) => {
    for (let x=0; x<row.length; x++) {
      if (row[x]===' ') continue
      c.fillStyle = colors[row[x]]
      c.fillRect((x-Math.floor(row.length/2))*unit, (y-rows.length)*unit,unit,unit)
    }
  })
}

export function monster(c: Brush, kind: string, time: number) {
  const boss = kind === 'boss', beat = Math.sin(time*.006)
  oval(c,'#060819ac',0,-4,boss?61:34,boss?18:11)
  if (kind==='bat') {
    c.translate(0,-25+beat*8); c.scale(1,1+beat*.12)
    pixels(c,bat,{'#':ink,v:'#7748ae',s:'#331f50',b:'#b275d4',r:'#ff4d5e',w:'#ffedce'},4)
    return
  }
  if (!boss) c.scale(.59,.59)
  c.translate(0,beat*3)
  glow(c,0,-68,113,boss?'#cf366699':'#99154966')
  for (const sign of [-1,1]) {
    c.save(); c.scale(sign,1)
    for (let i=0;i<4;i++) {
      const x = 68+i*10-i*i*4, y = -104+i*23 + 5*Math.sin(i+time*.005)
      const foot = 92+i*9-i*i*5
      poly(c,ink,11,-54,x-4,y-8,x+6,y-7,foot, -30+i*15, x-6,y+11,20,-28)
      poly(c,'#783863',17,-54,x-2,y-5,x+4,y-4,foot-4,-46+i*15,x-4,y+4,18,-39)
      poly(c,'#d48797',x-11,y+3,x,y-6,x+5,y+5,x-3,y)
    }
    c.restore()
  }
  oval(c,ink,0,-72,45,46); oval(c,'#46224f',0,-74,41,40)
  poly(c,'#783866',-34,-85,-19,-108,4,-113,23,-101,1,-101)
  poly(c,'#ff577a',0,-109,19,-91,0,-73,-19,-91)
  poly(c,'#ffe6aa',0,-102,6,-91,0,-80,-6,-91)
  oval(c,ink,0,-41,39,35); oval(c,'#30203f',0,-46,35,27)
  for (const sign of [-1,1]) {
    c.save(); c.scale(sign,1)
    poly(c,'#fff0cf',11,-24,25,-29,22,-12,9,-3,15,-16)
    for (const [x,y,r] of [[12,-40,8],[25,-51,5],[13,-60,4]]) {
      glow(c,x,y,18,'#ff2856ad'); oval(c,'#ff355e',x,y,r,r); oval(c,'#ffe7ba',x-1,y-2,r*.47,r*.48)
    }
    if (boss) poly(c,'#e9b564',0,-72,29,-91,23,-67,0,-61)
    c.restore()
  }
}

export function chest(c: Brush, opened: boolean) {
  oval(c,'#091320ad',0,-2,39,12)
  glow(c,0,-28,opened?100:64,opened?'#ffcd48ca':'#ffb43865')
  c.fillStyle=ink; c.fillRect(-32,-32,64,32)
  c.fillStyle='#a34525'; c.fillRect(-28,-28,56,24)
  c.fillStyle='#75252a'; c.fillRect(-28,-15,56,4)
  c.fillStyle='#ffd26c'; for (const x of [-25,19]) c.fillRect(x,-31,6,26)
  c.fillStyle=ink; c.fillRect(-33,opened?-59:-48,66,23)
  c.fillStyle=opened?'#5e2a2a':'#d87128'; c.fillRect(-29,opened?-55:-44,58,17)
  c.fillStyle='#ffcf61'; c.fillRect(-31,-31,62,5); c.fillRect(-7,-28,14,12)
  c.fillStyle=ink; c.fillRect(-2,-25,4,6)
  if (opened) for (let i=0;i<10;i++) oval(c,i%2?'#fff5a8':'#ffb632',-25+i*5.5,-35-i%3*3,6,5)
}
