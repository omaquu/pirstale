import {art,surface} from './relief.mjs';
import {tilt} from './routing.mjs';
import {onRail,gauge,halfGauge} from './rail36bed.mjs';
const {cos,sin,PI,abs}=Math;
const TAU=2*PI;
function poly(c,points,color){
  c.beginPath();for(const [x,y] of points)c.lineTo(x,y);c.closePath();
  if(color){c.fillStyle=color;c.fill()}
}
function oval(c,x,y,rx,ry,col){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fillStyle=col;c.fill();
}
// Borrow only the painted commodity from the four existing mill sprites.
// Discard the baked-in bucket and wheels: the chassis below turns with the track.
const cut={Ore:[33,66,79,88,174,36,151],Shards:[29,71,79,96,175,44,154],
  Herb:[34,78,79,103,170,55,157],Ingots:[34,65,79,88,166,35,147]};
const loads={};
export function cargo(kind){
  if(loads[kind])return loads[kind];
  const im=art['mill'+kind];if(!im?.naturalWidth)return;
  const [x,y,u,v,r,b,q]=cut[kind],cv=surface(r-x,v),c=cv.getContext('2d');
  // Flatten the diagonal bottom of the original isometric heap. Leave the
  // painted silhouette intact, and bury the lower edge behind the front rim.
  if(kind==='Herb')c.filter='brightness(1.65) saturate(1.35)';
  for(let i=x;i<r;i++){
    const base=i<u?y+(v-y)*(i-x)/(u-x):v+(b-v)*(i-u)/(r-u);
    const top=i>q?b*(i-q)/(r-q):0;
    if(base-top<2)continue;
    c.drawImage(im,i,top,1,base-top-1,i-x,v-base+top,1,base-top);
  }
  return loads[kind]=cv;
}
function wheel(c,x,y,a,spin){
  c.save();c.translate(x,y-3.6);
  c.scale(Math.max(.23,abs(cos(a))),1);
  oval(c,0,0,4.35,3.98,'#181317');oval(c,0,-.2,3.54,3.42,'#977451');
  oval(c,0,0,2.88,2.81,'#282125');
  c.rotate(spin);
  c.fillStyle='#75543b';for(let i=0;i<3;i++){c.fillRect(-2.87,-.45,5.74,.9);c.rotate(PI/3)}
  oval(c,0,0,1.52,1.5,'#2a2022');oval(c,0,0,1,1,'#e1b06b');
  c.restore();
}
function panel(c,l,r,stone){
  const w=Math.hypot(r[0]-l[0],r[1]-l[1]);
  if(w<.1)return;
  c.save();c.transform((r[0]-l[0])/w,(r[1]-l[1])/w,0,1,l[0],l[1]);
  c.fillStyle='#281a18';c.fillRect(0,0,w,10.4);
  for(let j=0;j<3;j++){
    const y=1+j*2.7;
    if(art.millBeam?.naturalWidth)c.drawImage(art.millBeam,j*4,0,54,13,0,y,w,2.52);
    c.fillStyle=j%2?'#91502550':'#c36e2f4d';c.fillRect(0,y,w,2.4);
    c.fillStyle='#e3b46e95';c.fillRect(0,y,w,.42);
  }
  if(stone){
    // Chipped slate cheek plates captured between the iron straps.
    const n=w>19?3:2;
    for(let i=0;i<n;i++){
      const x=w*i/n,b=w*(i+1)/n;
      poly(c,[[x+.2,4.2],[x+1,3.5],[b-.3,3.5],[b-.3,7.8],[x+.2,7.8]],i%2?'#615958':'#756c62');
      poly(c,[[x+.2,4.2],[x+1,3.5],[b-.3,3.5],[b-2,4.25],[x+2,5.4]],'#aaa594');
      poly(c,[[b-.3,5],[b-.3,7.8],[x+2,7.8]],'#494044');
    }
  }
  c.fillStyle='#a58058';c.fillRect(0,8.65,w,.68);
  c.fillStyle='#edc88c';c.fillRect(0,0,w,.74);
  for(const x of [1.8,w-1.8]){
    c.fillStyle='#272025';c.fillRect(x-1.54,-.6,3,10.8);
    c.fillStyle='#786655';c.fillRect(x-1.12,-.6,.7,9.3);
    c.fillStyle='#d9ad64';for(const y of [.6,7.1])c.fillRect(x-.65,y,1.35,1.28);
  }
  if(r[0]<l[0]){c.fillStyle='#17121a5c';c.fillRect(0,.65,w,9.4)}
  c.restore();
}
export function wagon(c,path,cart,t){
  const {x,y,a,distance,cargo:kind}=cart, k=gauge(y), ca=cos(a),sa=sin(a);
  c.save();c.translate(x,y);c.scale(k,k);
  const project=(u,v,h)=>[ca*u-sa*v,(sa*u+ca*v)*tilt-h];
  c.save();c.scale(1,tilt);c.rotate(a);
  oval(c,0,0,19,12,'#20111444');oval(c,0,0,16,9,'#180f14a0');
  c.restore();
  if(cart.direction){
    for(let i=0;i<4;i++){
      const q=(t*1.72+i*.25)%1, [u,v]=project(-cart.direction*(9+14*q),5*sin(7*i),q*2.6);
      oval(c,u,v,1.4+q*3,.65+q*1.1,`rgba(200,165,110,${.22*(1-q)})`);
    }
  }
  // Each flange sits over its own rail sample, including at a turnout.
  const wheels=[];
  for(const sign of [-1,1]){
    const [ax,ay,angle]=onRail(path,distance+sign*7.7*k);
    for(const side of [-1,1]){
      const d=halfGauge*side*gauge(ay);
      const wx=(ax-x-d*sin(angle))/k, wy=(ay-y+d*cos(angle)*tilt)/k;
      wheels.push([wx,wy,angle,distance/3.6]);
      oval(c,wx,wy,3,.78,'#140c11ce');
    }
  }
  wheels.sort((l,r)=>l[1]-r[1]);
  for(const w of wheels)wheel(c,...w);
  const rim=[[13,8],[-13,8],[-13,-8],[13,-8]].map(([u,v])=>project(u,v,15.2));
  const bottom=rim.map(([u,v])=>[u,v+10]);
  poly(c,bottom,'#231719');poly(c,rim,'#af865d');
  poly(c,rim.map(([x,y])=>[x*.88,(y+15.2)*.79-15.2]),'#281b17');
  poly(c,rim.map(([x,y])=>[x*.73,(y+15.2)*.48-14.54]),'#503322');
  if(!kind){
    // Recessed floorboards and the iron lip along the inside of the box.
    for(let i=-1;i<=1;i++){
      const v=i*3.1;
      poly(c,[project(-10,v-1.25,14.6),project(10,v-1.25,14.6),
        project(10,v+1.25,14.6),project(-10,v+1.25,14.6)],i?'#613d28':'#74482b');
    }
  }else if(cart.contents){
    const wide=11.6*abs(ca)+7.4*abs(sa),n=cart.contents.length;
    for(const [i,name] of cart.contents.entries()){
      const image=cargo(name);if(!image)continue;
      const u=cart.unload||0, f=Math.min(1,Math.max(0,(u-.12*i)*1.17));
      const w=wide*(n===1?2:1.28),h=name==='Shards'?17:15;
      c.save();
      c.translate((i-(n-1)*.5)*wide*.9+(cart.dx||0)*f/k,
        -12+(14+(cart.dy||0)/k)*f-11*sin(PI*f));
      c.rotate(f*1.05);c.scale(1-.48*f,1-.48*f);
      c.globalAlpha*=Math.min(1,5*(1-f));
      c.drawImage(image,-w*.5,-h,w,h);c.restore();
    }
  }else{
    const image=cargo(kind),half=11.6*abs(ca)+6.65*abs(sa);
    const height=kind==='Shards'?16:14;
    if(image){
      c.save();
      // Small heap at the far lip and the principal load in front of it.
      c.scale(-1,1);c.drawImage(image,-half*.95,-15-height*.83,half*1.9,height*.88);
      c.scale(-1,1);c.drawImage(image,-half,-11.2-height,half*2,height);
      c.restore();
    }
  }
  for(let i=0;i<4;i++){
    const l=rim[i],r=rim[(i+1)%4];if(l[0]<=r[0])continue;
    const end=i%2===1;
    panel(c,end?l:r,end?r:l,cart.id===0||cart.id===1||cart.id==='mine');
  }
  c.restore();
}
