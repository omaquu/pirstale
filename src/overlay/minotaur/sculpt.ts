import type { GaussianModel } from '../GaussianActor'
import { Surface, tau, normalize, type Vec } from './geometry'
import pigmentStudy from './minotaur-front.webp'

type Slice = [row:number, left:number, right:number, z:number, forward:number, back:number]
type Part = 'body'|'head'|'mane'|'arm'|'leg'|'cloth'|'hoof'|'ear'
export const minotaurJoints = { hips:0, chest:1, head:2, upperArm:3, forearm:5, thigh:7, shin:9, foot:11 } as const
const J = minotaurJoints
// Landmarks are expressed on the square, front-facing 440-unit anatomy study. Positive Z faces the viewer.
export function studyPoint(column:number, row:number, z:number):Vec {return [(column-220)/115,(436-row)/115,z/115]}
const body:Slice[]=[
 [48,203,237,-7,11,13],[60,191,249,-8,18,19],[72,177,263,-9,24,21],[85,157,283,-7,27,25],
 [100,148,292,-4,30,27],[116,155,285,-3,31,26],[130,166,274,-3,25,24],
 [145,171,269,-3,20,20],[165,176,264,-1,18,18],[181,179,261,0,17,18],
 [196,174,266,1,19,21],[212,163,277,0,22,25],[222,164,276,-1,20,24],[236,177,263,0,14,17],[242,201,239,0,7,9]]
const head:Slice[]=[
 [5,217,223,-4,2,2],[8,206,234,-5,9,10],[14,198,242,-6,16,16],[22,193,247,-4,19,22],
 [30,194,246,-1,21,24],[38,195,245,0,25,24],[44,198,242,3,28,21],
 [51,201,239,6,30,21],[59,205,235,9,33,18],[65,207,233,12,35,17],
 [70,208,232,13,35,16],[75,209,231,12,31,16],[79,210,230,9,24,14],[85,212,228,7,14,12],
 [100,216,224,4,7,7],[110,219,221,2,1,1]]
const arm:Slice[]=[
 [78,269,274,-5,3,4],[84,264,284,-3,11,13],[94,265,295,0,16,16],[107,267,302,0,19,17],
 [118,269,304,0,18,17],[130,274,308,0,15,16],[143,278,313,0,15,15],
 [155,285,320,0,13,13],[165,290,324,0,14,15],[180,295,327,1,12,14],
 [188,301,328,1,12,11],[199,308,331,1,12,12],[209,311,333,2,11,11],
 [222,315,335,3,10,9],[229,315,335,4,8,7],[240,315,334,5,8,7],[247,317,332,6,6,5],
 [252,320,330,6,3,3]]
const leg:Slice[]=[
 [203,244,268,-1,13,17],[214,237,276,0,19,21],[228,237,280,2,21,23],[246,239,283,4,21,21],
 [263,241,284,6,21,20],[279,247,282,7,15,17],[292,252,282,9,14,13],
 [303,251,287,8,15,15],[316,252,288,4,16,18],[330,256,283,-1,13,16],
 [343,263,282,-7,10,13],[354,263,284,-11,11,12],[366,265,287,-12,11,12],
 [380,266,287,-9,9,11],[393,266,291,-4,10,11],[403,266,296,0,13,13],[413,267,298,4,14,14],[419,269,298,7,12,13]]
const cloth:Slice[]=[
 [196,181,258,8,13,11],[205,187,255,12,15,8],[217,193,250,15,12,5],[230,197,247,16,10,4],
 [245,198,245,17,8,3],[261,201,242,16,7,3],[278,201,239,14,6,3],[291,202,238,13,6,2],
 [307,204,234,11,5,2],[321,209,232,10,3,2],[334,212,228,9,3,1],[345,216,223,9,2,1],[353,219,220,9,1,1]]
const ear:Slice[]=[[36,245,251,-4,2,2],[39,243,259,-3,5,4],[43,244,264,-2,5,4],[46,247,262,-2,4,3],[49,251,257,-2,2,2]]
const mane:Slice[]=[[22,203,237,-14,8,14],[34,196,244,-15,11,17],[48,187,253,-13,15,20],
 [63,179,261,-14,16,22],[74,169,271,-16,16,22],[85,157,283,-14,13,20],[94,154,286,-14,10,16],[102,164,276,-15,7,10]]
const hoof:Slice[]=[[405,275,287,6,6,8],[411,270,294,8,9,12],[418,266,300,10,14,12],[427,265,304,12,17,13],[433,266,306,13,17,13],[435,268,304,13,16,11],[436,275,299,13,9,7]]
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v))
const gauss=(x:number,y:number,rx:number,ry:number)=>Math.exp(-((x/rx)**2+(y/ry)**2))
function mixPigment(a:number,b:number,t:number){
 const channel=(shift:number)=>Math.round(((a>>shift)&255)*(1-t)+((b>>shift)&255)*t)
 return (channel(16)<<16)|(channel(8)<<8)|channel(0)
}
function cross(a:Vec,b:Vec):Vec{return normalize([a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]])}
function section(rows:Slice[],y:number):Slice{
 let i=0
 while(i<rows.length-2&&rows[i+1][0]<y)i++
 const a=rows[i],b=rows[i+1],f=clamp((y-a[0])/(b[0]-a[0]),0,1)
 return a.map((v,k)=>v+(b[k]-v)*f) as Slice
}
function build(pixels:ImageData):GaussianModel {
 const s=new Surface(), n=pixels.width
 let seed=90371
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 function ink(x:number,y:number,brightness=1){
  const k=4*(Math.floor(clamp(y*n/440,0,n-1))*n+Math.floor(clamp(x*n/440,0,n-1)))
  const rgb=pixels.data
  return (clamp(Math.round(rgb[k]*brightness),0,255)<<16)|(clamp(Math.round(rgb[k+1]*brightness),0,255)<<8)|clamp(Math.round(rgb[k+2]*brightness),0,255)
 }
 function volume(kind:Part, rows:Slice[], side:number, step:number){
  const sideIndex=side===-1?0:1
  function loc(row:number,angle:number):Vec {
   const [,left,right,offset,front,back]=section(rows,row)
   const sn=Math.sin(angle),cs=Math.cos(angle), rad=(right-left)/2
   const x=(left+right)/2+rad*sn
   const depth = kind === 'body' ? 1.48 : kind === 'head' ? (cs >= 0 ? 1.25 : 1.47) :
    kind === 'arm' || kind === 'leg' ? 1.24 : kind === 'mane' ? 1.39 : 1.12
   let z=offset+cs*(cs>=0?front:back)*depth
   if(kind==='body'){
    z+=Math.max(0,cs)*(6*gauss(Math.abs(x-220)-24,row-112,16,12)+3*gauss(Math.abs(x-220)-12,row-152,8,25))
    z-=Math.max(0,-cs)*(10*gauss(Math.abs(x-220)-22,row-104,17,28)+7*gauss(Math.abs(x-220)-18,row-213,17,20))
   }
   if(kind==='head'&&cs>0){
    // A broad nasal pad has a blunt face, two recessed nostrils and a break above the lip.
    z+=(Math.sqrt(cs)-cs)*front*gauss(0,row-68,1,7)
    z+=cs*8*gauss(x-220,row-63,20,17)
    z+=cs*(4*gauss(Math.abs(x-220)-13,row-40,5,4)-2*gauss(Math.abs(x-220)-15,row-46,3,2)
     -2.7*gauss(Math.abs(x-220)-6.2,row-69.7,2.4,1.8)-1.4*gauss(x-220,row-77.7,9,1.1))
   }
   if(kind==='leg'||kind==='hoof')z+=side*11*clamp((row-204)/155,0,1)
   if(kind==='arm')z-=side*9*clamp((row-88)/130,0,1)
   if(kind==='hoof')z-=Math.max(0,cs)*6*gauss(x-284,row-427,1.9,11)
   if(kind==='cloth')z+=Math.sin(x*.76+row*.085)*Math.max(0,cs)*1.8+9*Math.max(0,1-(row-196)/50)
   return [side<0?440-x:x,row,z]
  }
  for(let row=rows[0][0]+step*.35;row<rows[rows.length-1][0];row+=step){
   const [,l,r,,front,back]=section(rows,row)
   const a=(r-l)/2,b=(front+back)*.67
   const count=Math.max(7,Math.ceil(Math.PI*(3*(a+b)-Math.sqrt((3*a+b)*(a+3*b)))/step))
   const shift=rand()
   for(let j=0;j<count;j++){
    const angle=tau*(j+shift)/count, c=Math.cos(angle)
    const [x,y,z]=loc(row,angle),[xa,ya,za]=loc(row+.2,angle),[xb,yb,zb]=loc(row,angle+.01)
    let normal=cross([xa-x,y-ya,za-z],[xb-x,y-yb,zb-z])
    if(normal[2]*c<0)normal=normal.map(v=>-v) as Vec
    let tx=x,ty=y
    if(c<.18){
     // The back has a mane, shoulder blades, spine and hamstrings. Sample matching materials only.
     if(kind==='head'||kind==='ear'||kind==='mane'){tx=213+8*Math.sin(angle*5+row*.11);ty=9+(row*.25)%18}
     if(kind==='body'){tx=175+7*Math.sin(angle*5+row*.04);ty=row<94?65+row%21:row<184?103+row%12:190+row%16}
     if(kind==='cloth'){tx=205+9*Math.sin(angle*3+row*.03);ty=row}
     if(kind==='leg'||kind==='arm')tx=side<0?440-(l+(r-l)*(.34+.2*Math.sin(angle*3))):l+(r-l)*(.34+.2*Math.sin(angle*3))
    }
    const frontColour=kind==='mane'?ink(220+(x<220?-1:1)*(29+5*Math.sin(angle*9+row*.06)),54+(row*.72)%24):ink(x,y)
    const backMix=clamp((.18-c)/.8,0,1)
    const colour=backMix?mixPigment(frontColour,ink(tx,ty,.88+.085*Math.cos(angle*5+row*.035)),backMix):frontColour
    s.joint=kind==='head'||kind==='ear'||kind==='mane'?J.head:kind==='body'?(y>190?J.hips:J.chest):
     kind==='arm'?(y<158?J.upperArm:J.forearm)+sideIndex:kind==='leg'?(y<294?J.thigh:J.shin)+sideIndex:
     kind==='hoof'?J.foot+sideIndex:J.hips
    const angular=kind==='hoof'||kind==='cloth'&&y<211||kind==='arm'&&(y>182&&y<225||y>121&&y<138)
    const footprint=kind==='head'?.71:.88
    s.dot(studyPoint(x,y,z),normal,step/115*footprint,colour,1,.43,angular?1:0)
   }
  }
 }
 volume('body',body,1,1.85);volume('cloth',cloth,1,1.38)
 for(const side of [-1,1]){
  volume('leg',leg,side,1.85);volume('hoof',hoof,side,1.23);volume('arm',arm,side,1.58);volume('ear',ear,side,.88)
  s.joint=J.forearm+(side===-1?0:1)
  const digit=(x:number,y:number,z:number,length:number,curl:number,radius:number,thumb=false)=>{
   s.tube(t=>studyPoint(220+side*(x-220-curl*t*t),y+length*t,z-side*9+3*Math.sin(t*Math.PI)-2*t),
    t=>radius*(1-.63*t*t)/115,(t,a)=>{
     if(t>.85&&Math.cos(a)>.38)return 0x7d6855
     return ink(321+2*Math.cos(a),236+8*t,.88+.13*Math.cos(a)+(thumb?.06:0))
    },.009)
  }
  digit(316,232,9,21,10,3.8,true)
  digit(320,246,11,24,11,3.4);digit(325,247,7,27,12,3.65)
  digit(329,246,3,25,11,3.4);digit(332,244,-1,22,10,2.85)
 }
 volume('mane',mane,1,2.2);volume('head',head,1,.72)
 // Each horn grows outward, curls upward and turns toward the viewer at its ivory point.
 const horn:Vec[]=[[243,29,-5],[250,31,-7],[260,34,-8],[269,35,-7],[277,32,-4],[283,27,-1],[286,20,3],[286,13,6],[284,6,10],[281,1,13]]
 for(const side of [-1,1]){
  s.joint=J.head
  const path=(t:number):Vec=>{
   const f=t*(horn.length-1),i=Math.min(horn.length-2,Math.floor(f)),a=horn[i],b=horn[i+1],u=f-i
   return studyPoint(220+side*(a[0]+(b[0]-a[0])*u-220),a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u)
  }
  s.tube(path,t=>8*(1-t)**.77/115,(t,a)=>{
   const p=path(t),x=220+p[0]*115,y=436-p[1]*115
   if(t>.87){const fade=(t-.87)/.13;return ((167+Math.round(30*fade))<<16)|((147+Math.round(29*fade))<<8)|(116+Math.round(27*fade))}
   return ink(x,clamp(y+Math.sin(a)*3*(1-t),1,38),(.98+.045*Math.sin(t*129+a*.3))*(.96+.07*Math.cos(a)))
  },.009)
 }
 // A layered fringe runs back from the temples over the shoulders, with a second tier below the jaw.
 // Each tapered lock has a visible dark root and follows the curvature of the skull in profile.
 for(let i=0;i<1900;i++){
  const a=rand()*tau,c=Math.cos(a),nape=i%3===0,y=nape?26+rand()*66:7+rand()*65
  if(c>.45&&y>25&&!nape)continue
  const [,l,r,off,fd,bd]=section(nape?mane:head,y),half=(r-l)/2
  const x=220+Math.sin(a)*half,z=off+c*(c>0?fd*1.25:bd*1.42)
  const length=2+rand()*6+Math.max(0,y-26)*.20
  const spread=Math.sin(a)*length*(.20+rand()*.52),shade=.82+rand()*.5
  const color=ink(210+rand()*18,10+rand()*11,shade),curl=(rand()-.5)*2.5
  const rings=Math.ceil(length/.88)
  s.joint=J.head
  for(let h=0;h<rings;h++){
   const t=h/rings
   s.dot(studyPoint(x+spread*t+curl*Math.sin(t*Math.PI),y+length*t,z+c*(.8+1.6*t)-2*t*t),
    [Math.sin(a),-.2,c],(.76-.48*t)/115,color,1,.75)
  }
 }
 return s.finish(13)
}
let cached:Promise<GaussianModel>|undefined
export function loadMinotaur(){
 return cached??=new Promise<GaussianModel>((resolve,reject)=>{
  const image=new Image()
  image.onload=()=>{try{
   const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight
   const context=canvas.getContext('2d',{willReadFrequently:true})
   if(!context)throw new Error('Materiaalitutkielman luku epäonnistui.')
   context.drawImage(image,0,0);resolve(build(context.getImageData(0,0,canvas.width,canvas.height)))
  }catch(error){cached=undefined;reject(error)}}
  image.onerror=()=>{cached=undefined;reject(new Error('Minotauruksen materiaali puuttuu.'))}
  image.src=pigmentStudy
 })
}

