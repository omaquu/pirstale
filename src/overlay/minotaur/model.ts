import { Surface, lerp, tau, type Vec } from './geometry'

const hide=0x594033, dark=0x302523, iron=0x41494b, bronze=0xad6e3c, verdigris=0x548581
const cloth=0x3a3539, ivory=0xd6ae86, gold=0xefbc70
export const shoulders: Vec[]=[[-.55,1.96,0],[.55,1.96,0]]
export const axeBlade: Vec=[1.11,2.14,.36]

export function buildMinotaur(){
  const s=new Surface()
  function limb(a:Vec,b:Vec,r:number,colour:number){
    s.tube(t=>lerp(a,b,t),t=>r*(.73+.27*Math.sin(t*Math.PI)),colour)
    s.oval(b,[r*.71,r*.68,r*.70],colour)
  }
  for(const sign of [-1,1]){
    const hip:Vec=[sign*.28,1.14,-.05], knee:Vec=[sign*.42,.65,.16], ankle:Vec=[sign*.51,.20,-.08]
    limb(hip,knee,.245,cloth)
    limb(knee,ankle,.15,hide)
    s.tube(t=>lerp(knee,ankle,.59+t*.23),()=>.15,(t)=> t<.24||t>.8?bronze:iron)
    for(const toe of [-1,1]) s.oval([ankle[0]+toe*.075,.115,.065],[.081,.115,.206],0x584b42,.029)
  }
  s.joint=1
  s.oval([0,1.20,-.04],[.435,.36,.32],cloth)
  s.oval([0,1.52,-.025],[.46,.51,.305],hide)
  s.oval([0,1.86,-.055],[.65,.39,.39],hide)
  for(const sign of [-1,1]){
    s.oval([sign*.28,1.88,.18],[.32,.236,.195],hide)
    s.rod([sign*.50,2.08,.16],[sign*.16,1.55,.29],.047,bronze,.031)
  }
  for(let i=0;i<5;i++){
    const a=1.30 + i*.027
    s.tube(t=>[.438*Math.sin(t*tau),a,.31*Math.cos(t*tau)-.025],()=>.022,i===0||i===4?bronze:dark,.033)
  }
  s.oval([0,1.36,.302],[.123,.112,.033],bronze,.025)
  s.oval([0,1.36,.33],[.069,.070,.020],verdigris,.022)
  s.tube(t=>[-.08-.07*t,1.36-.61*t,.31+.085*Math.sin(Math.PI*t)],t=>.068-.026*t,0x95633b)
  s.oval([0,2.14,-.04],[.335,.32,.282],dark)
  s.joint=2
  s.oval([0,2.37,.085],[.344,.333,.295],hide)
  s.oval([0,2.25,.34],[.219,.14,.208],0x806454,.025)
  for(const sign of [-1,1]){
    s.oval([sign*.104,2.27,.51],[.050,.032,.029],dark,.019)
    s.oval([sign*.203,2.447,.307],[.059,.024,.042],0xffa32f,.017)
    s.oval([sign*.225,2.494,.251],[.109,.043,.082],dark,.022)
    s.tube(t=>[sign*(.258+.28*t),2.415+.077*Math.sin(Math.PI*t)-.028*t,.04-.08*t],
      t=>.094*(1-t)+.008,hide,.025)
    s.tube(t=>[sign*(.244+.75*t-.29*t*t),2.53+.10*t+.51*t*t,.046-.14*Math.sin(Math.PI*t)+.113*t*t],
      t=>(.145*(1-t)**.82+.009)*(1+.05*Math.cos(t*58)),(t)=>Math.cos(t*58)>.84?0x87674e:ivory,.024)
  }
  // Ring follows the muzzle and leaves the nostrils readable in silhouette.
  s.tube(t=>[.068*Math.cos(t*tau),2.185+.070*Math.sin(t*tau),.489],()=>.014,gold,.016)
  for(let k=0;k<15;k++){
    const a=k*tau/15
    s.tube(t=>[Math.cos(a)*(.241+.074*t),2.35-.34*t,.06+Math.sin(a)*(.215+.01*t)],
      t=>.059*(1-t)+.008,k%2?dark:hide,.033)
  }

  for(const [index,sign] of [-1,1].entries()){
    s.joint=3+index
    const shoulder=shoulders[index], elbow:Vec=[sign*.78,1.60,.025], hand:Vec=sign>0?[1.045,1.31,.30]:[-.81,1.18,.21]
    limb(shoulder,elbow,.206,hide)
    limb(elbow,hand,.159,hide)
    s.oval(hand,[.143,.16,.12],hide,.028)
    s.oval([shoulder[0]+sign*.04,2.00,-.035],[.257,.182,.280],bronze)
    s.oval([shoulder[0]+sign*.04,2.044,-.035],[.244,.165,.265],iron)
    s.tube(t=>lerp(elbow,hand,.47+.41*t),t=>.157-.025*t,t=>t<.14||t>.87?bronze:iron)
    for(let i=0;i<4;i++)s.oval([hand[0]+(i-1.5)*.045,hand[1]-.060,hand[2]+.077],[.027,.058,.042],0x67493a,.021)
  }
  s.joint=4
  s.rod([1.00,.84,.27],[1.14,2.35,.38],.035,bronze,.029)
  s.tube(t=>lerp([1.025,1.06,.286],[1.073,1.56,.326],t),()=>.043,t=>Math.sin(t*56)>.75?bronze:dark,.024)
  // Two crescent blades sampled as solid plate cross-sections with a bevelled bronze cutting edge.
  for(const sign of [-1,1]){
    for(let row=0;row<34;row++){
      const v=row/33, y=axeBlade[1]+(v-.5)*.66
      const outer=.27+.115*Math.sin(Math.PI*v)
      const inner=.043+.18*Math.abs(2*v-1)**1.5
      for(let col=0;col<=16;col++){
        const u=col/16, x=axeBlade[0]+sign*(inner+(outer-inner)*u)
        for(const face of [-1,1])s.dot([x,y,.36+face*(.013+.033*(1-u))],[.32*sign*u,0,face],.021,
          u>.79||v<.05||v>.95?bronze:Math.sin(row*.6+col*.37)>.88?verdigris:iron)
      }
    }
  }
  s.oval(axeBlade,[.098,.080,.086],bronze,.022)
  return s.finish(5)
}
