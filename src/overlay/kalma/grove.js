// Local graveyard units. The ellipse is centred on the table, not on Kalma.
const tau = Math.PI * 2
const { sin, cos, abs, floor, max, min, hypot } = Math
const rx = 4.33 * .86 / .42, rz = 4.33 * 1.08 / .42, cz = .35 / .42
const stone = [0x737993, 0x646e8a, 0x626980, 0x535e78]
const trim = [0xb5b6b3, 0x9499b1, 0xaba9b0]
const bark = [0x403348, 0x514254, 0x594153, 0x372d40]
const moss = [0x467060, 0x395944, 0x66774e, 0x89935b]
const up = [0,1,0], east = [1,0,0]
const offerings = [
  [-6.9,-1.05,.05],[-5.25,-3.6,.03],[-3.72,-5.30,.10],[-2.85,-2.36,.06],
  [2.91,-2.72,.05],[4.32,-4.93,.03],[5.7,-2.01,.07],[7.23,-.83,.08],
  [-6.35,-4.23,1.52],[5.62,-3.61,1.58],[-2.05,-6.47,.08],[1.61,-6.12,.07],
]
// One emitter definition drives wax, flame, bounced light and the soft mist pass.
export const flames = offerings.flatMap(([x,z,y],i) => Array.from({length:3},(_,k)=>[
  x+(k-1)*.177,y+[.38,.58,.272][k]+.06*sin(i*8+k),z+.11*cos(i+k*3),
]))

export function paintGrove(points) {
  for (let i=0; i<points.length; i+=10) {
    const x=points[i], y=points[i+1], z=points[i+2]
    let amber=0
    for (let j=0;j<offerings.length;j++) {
      const p=offerings[j], d=(x-p[0])**2+(z-p[1])**2+(y-p[2]-.37)**2
      if(d<3) amber+=.83*(1-d/3)**3/(1+2*d)
    }
    const pool=max(0,1-(x*x+(z+4.57)**2)/14)**2*max(0,1-y*.26)
    points[i+6]=min(1,points[i+6]+amber)
    points[i+7]=min(1,points[i+7]+amber*.47+pool*.34)
    points[i+8]=min(1,points[i+8]+amber*.116+pool*.21)
  }
}

export function grove({splat, tube, cuboid, axes, add, mix, ground, pick, rng, jitter, grave, skull}) {
  const flat=axes(0,0,0)
  const line=(a,b,r,c)=>tube(t=>mix(a,b,t),r,max(.034,r*1.12),c)
  // Recessed flagstones. The original earth and gravel remain visible in broken patches.
  for(let j=-100;j<=100;j++)for(let i=-80;i<=80;i++) {
    const x=i*.112, z=j*.112+cz, d=hypot(x/rx,(z-cz)/rz)
    if(d>.998)continue
    const r=hypot(x,z+4.57), a=Math.atan2(x,z+4.57)
    const band=floor(r/.62), u=r/.62-band, v=a*(band+1)/.97+.39*(band%2)
    const seam=u<.14||v-floor(v)<.17/(band+1)
    const granite=sin(floor(v)*17+band*51)+.38*sin(x*11+z*2)
    const paving=(r<3.69 || (abs(x+.32*sin(2*z))<1.38 && z<4)) && d<.78
    const col=paving?(seam?0x242738:granite>.45?0x676984:granite>-.4?0x545e73:0x45495f):
      d>.945?0x444768:sin(x*1.72+z*.87+sin(z*1.8))+.47*sin(x*3.1-z)+.35*sin(x+z*4.9)+jitter()*.43>.55?0x354854:0x343b4f
    const y=paving?.078+(seam?-.025:.009*granite):min(.07,ground(x,z)*.4+.035)
    splat([x,y,z],[.089,.089,.013],col,.96,up,east,.18,1)
  }
  // Split basalt stave wall, with a pair of bronze fillets and a lozenge frieze.
  for(let i=0;i<640;i++) {
    const a=tau*i/640, k=i%10, n=[sin(a),0,cos(a)], tangent=[cos(a),0,-sin(a)]
    const ridge=sin(floor(i/10)*43), inset=k===0?.978:.999+.007*ridge
    for(let j=0;j<=16;j++) {
      const y=.038-j*.10, edge=j===1||j===14, f=inset-.018*(j/16)+(edge?.009:0)
      const jewel=abs(k-5)+abs(j-8)===3
      const color=k===0?0x242439:edge?0xc1945b:jewel?0x79928d:k===5&&j===8?0x60efbf:
        j===0?0x85819a:j>=15?0x312c46:ridge>.3?0x42435c:0x35384e
      splat([rx*f*sin(a),y,cz+rz*f*cos(a)],[.085,.08,.019],color,.96,n,tangent,.15,1)
    }
  }
  // Concentric grave seal and broken inlaid spokes, all below the shadow receiver.
  for(const r of [2.37,2.52,3.54])for(let i=0;i<360;i++) {
    const a=tau*i/360
    if(i%30<3 || sin(a*5+r*6)<-.91)continue
    splat([r*sin(a),.12,-4.57+r*cos(a)],[.054,.031,.009],r===2.52?0xefe3a3:0x64e5b3,1,up,[cos(a),0,-sin(a)],.11,1)
  }
  // Two offsets in the stone courses keep the keystone clear of the face in the raid camera.
  const yaw=.56, origin=[-2.46,0,-7.34]
  const gate=(x,y,z=0)=>[origin[0]+x*cos(yaw)+z*sin(yaw),y,origin[2]-x*sin(yaw)+z*cos(yaw)]
  for(const side of [-1,1]){
    const pillar=(y,w,h,palette)=>cuboid(gate(side*2.08,y),[w,h,w*.93],axes(0,yaw,0),palette,.105)
    for(let j=0;j<8;j++)pillar(.29+.565*j,.345+.02*jitter(),.267,j===0?trim:stone)
    for(const y of [.23,.56,4.22,4.52])pillar(y,.47,.105,trim)
    for(const dx of [-.22,.22]) line(gate(side*2.08+dx,.61,.35),gate(side*2.08+dx,4.33,.35),.051,0x9391a4)
    for(let j=0;j<4;j++) {
      const y=1+j*.80
      for(const s of [-1,1])for(const t of [-1,1])line(gate(side*2.08,y+s*.26,.375),gate(side*2.08+t*.135,y,.375),.027,0x73ecba)
    }
  }
  const arch=(a,r,z)=>gate(cos(a)*r,4.59+sin(a)*r,z)
  for(let i=0;i<19;i++) {
    const a=(i+.5)*Math.PI/19, key=i===9
    cuboid(arch(a,2.08,0),[key?.53:.34,.158,key?.40:.32],axes(0,yaw,a),i%4===1?trim:stone,.099)
    line(arch(a,1.77,.35),arch(a,2.23,.35),.026,0xc0a364)
    if(i%2)for(let k=0;k<16;k++) {
      const p=arch(a+jitter()*.18,2.43+jitter()*.12,jitter()*.62)
      splat(p,[.10,.084,.093],pick(moss))
    }
  }
  for(const r of [1.71,2.39])tube(t=>arch(t*Math.PI,r,.33),.047,.062,r<2?0x83ffcc:0xb8a183)
  // Weathered memorials, stepped bases and ironwork are all behind the actor line.
  for(const [x,z,h,yaw,tilt,type] of [
    [-6.8,-1.95,1.93,.6,-.19,1],[-5.5,-4.3,1.75,.4,-.23,0],[-4.45,-2.24,1.33,.26,.15,0],
    [-3.61,-5.98,2.15,.42,-.09,1],[-3.49,-3.38,1.23,.58,.29,0],[3.57,-3.28,1.46,-.25,-.13,0],
    [4.23,-5.81,2.53,-.42,.19,1],[5.62,-2.69,1.22,.35,.27,0],[7.06,-1.58,2.12,-.14,-.17,1],
    [2.91,-6.22,1.68,-.16,-.18,0],[-5.38,-1.16,.83,.47,-.31,1],
  ]) grave(x,z,h,yaw,tilt,type)
  for(const [x,z,height] of [[-6.35,-4.23,1.52],[5.62,-3.61,1.58]]) {
    cuboid([x,height*.5,z],[.30,height*.5,.31],flat,stone,.092)
    for(const y of [.18,height-.08])cuboid([x,y,z],[.42,.08,.42],flat,trim,.082)
    skull([x,height-.47,z+.32],.36,axes(-.12,.07,0))
  }
  for(const side of [-1,1]) {
    const fence=(t,y)=>[side*(2.5+t*4.44),y,-6.94+3.76*t*t]
    for(const y of [.39,.94])tube(t=>fence(t,y),.038,.077,0x828297)
    for(let i=0;i<16;i++) {
      const t=i/16, h=1.36+.17*sin(i*2.6)
      line(fence(t,0),fence(t,h),.034,0x62687a)
      splat(fence(t,h),[.067,.143,.066],0xc39c70,1,null,null,.13,1)
    }
  }
  // Bent ash trees: branch forks have their own heading; trailing moss hangs vertically.
  function ash(x,z,height,side) {
    const root=[x,0,z]
    function limb(start,delta,r,level,phase) {
      const end=add(start,delta)
      const path=t=>add(mix(start,end,t),[r*1.24*sin(t*6.28)*cos(phase),-.16*sin(t*3.14),r*sin(t*9.42)])
      tube(path,t=>r*(1-.69*t),max(.049,r*.49),(_,i)=>i%5===0?0x856875:pick(bark))
      if(level<=0)return
      for(let j=0;j<(level===3?6:3);j++) {
        const u=.36+.63*(j+1)/(level===3?6:3), a=phase+j*2.43
        const len=height*(.085+.078*level)*(.76+.41*rng())
        limb(path(u),[len*(cos(a)+.21*side),len*(.11+.78*rng()),len*sin(a)*.56],r*(.36+.12*rng()),level-1,a+.9)
        if(level===2 && rng()<.51) {
          const p=path(u)
          for(let k=0;k<4;k++) {
            const length=.28+rng()*.69
            for(let d=0;d<length;d+=.071)splat(add(p,[k*.057+.043*sin(d*8),-d,.03*cos(k)]),[.042,.078,.045],pick(moss))
          }
        }
      }
    }
    limb(root,[side*height*.11,height,.14],height*.085,3,x*3.7)
    for(let j=0;j<7;j++)tube(t=>add(root,[t*cos(j*2.4)*1.62,.65*(1-t)**4+.06,t*sin(j*2.4)*1.62]),t=>.17*(1-t)+.025,.091,()=>pick(bark))
  }
  ash(-7.14,-2.92,4.84,-1); ash(6.54,-3.72,4.43,1)
  ash(-5.65,-5.88,3.42,-1); ash(3.28,-7.04,3.69,1)
  for(let i=0;i<520;i++) {
    const x=jitter()*17,z=-.73-rng()*7.8
    if(hypot(x/rx,(z-cz)/rz)>.97 || abs(x)<2.86)continue
    const y=ground(x,z)+.08
    for(let k=0;k<8;k++) {
      const a=k*2.4,l=.1+rng()*.29
      splat([x+.11*cos(a),y+l*.3,z+.11*sin(a)],[l*.49,.048,.025],pick(moss),.94,[cos(a),-.8,sin(a)],[.8*cos(a),1,.8*sin(a)])
    }
  }
  for(const [x,y,z] of flames) {
    tube(t=>[x,y-.43+t*.36,z],.057,.042,t=>t>.64?0xffdfa1:0xb37347)
    splat([x,y,z],[.058,.136,.061],0xff9726)
    splat([x,y-.02,z+.037],[.039,.091,.041],0xfffcd3)
  }
}
