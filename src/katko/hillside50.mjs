// The 77 values are contact heights, not independent raised hex prisms.
// Each junction belongs to three centres. Include a zero-height apron so the
// boundary blends back into the outer landscape without skirts or cracks.
const rise=.21;
const saved=new Map();
export function hillside50(b,upright,tile){
 const f=b?.field50;
 if(b?.siege||!f||f.kind==='siege'||f.heights?.length!==77)return null;
 const key=f.heights.join('');
 if(!key.includes('1')&&!key.includes('2'))return null;
 const cached=saved.get(upright);
 if(cached?.key===key)return cached;
 const mesh=[],bins=new Map(),cells=[];
 const id=(x,z)=>Math.floor(x)+64*Math.floor(z);
 const corners=new Map();
 // Integer quarter columns and third rows identify a corner exactly, in
 // either orientation. First gather the height contributions, then fan.
 for(let r=-1;r<=7;r++)for(let c=-1;c<=11;c++){
  const col=c*4-21+2*(r&1),row=(r-3)*3;
  const i=c>=0&&c<=10&&r>=0&&r<=6?r*11+c:-1;
  const [x,z]=tile(col/4,row/3),y=i<0?0:f.heights[i]*rise;
  const ring=[[0,2],[2,1],[2,-1],[0,-2],[-2,-1],[-2,1]].map(([u,v])=>{
   const k=col+u+128*(row+v);
   if(!corners.has(k)){
    const [a,b]=tile((col+u)/4,(row+v)/3);
    corners.set(k,[a,0,b]);
   }
   const p=corners.get(k);p[1]+=y/3;return p;
  });
  const patch={center:[x,y,z],ring};
  mesh.push(patch);if(i>=0)cells[i]=patch;
 }
 for(const {center:[x,y,z],ring} of mesh)for(let k=0;k<6;k++){
  const [a,h,b]=ring[k],[c,g,d]=ring[(k+1)%6];
  if(!y&&!h&&!g)continue;
  const det=(a-x)*(d-z)-(b-z)*(c-x);
  const tri={x,y,z,u:(d-z)/det,v:(x-c)/det,s:(z-b)/det,t:(a-x)/det,dh:h-y,dg:g-y};
  for(let i=Math.floor(Math.min(x,a,c));i<=Math.max(x,a,c);i++)
   for(let j=Math.floor(Math.min(z,b,d));j<=Math.max(z,b,d);j++){
    const key=id(i,j);if(!bins.has(key))bins.set(key,[]);bins.get(key).push(tri);
   }
 }
 function ground(x,z){
  const bin=bins.get(id(x,z));
  if(bin)for(const p of bin){
   const dx=x-p.x,dz=z-p.z,u=p.u*dx+p.v*dz,v=p.s*dx+p.t*dz;
   if(u>=-1e-8&&v>=-1e-8&&u+v<=1.00000001)return p.y+p.dh*u+p.dg*v;
  }
  return 0;
 }
 // From a grazing camera a steep face can hide a cell or turn a projected
 // corner inside out. Keep the eye above every face and corner plane, with
 // a margin for the replay dolly, pitch and yaw. Compute only on map change.
 let pitch=0;
 function clear([x,y,z],[a,h,b],[c,g,d]){
  const det=(a-x)*(d-z)-(b-z)*(c-x);
  const gx=((d-z)*(h-y)-(b-z)*(g-y))/det,gz=((a-x)*(g-y)-(c-x)*(h-y))/det;
  const slope=Math.max(0,gz)+Math.abs(gx)*.05;
  const offset=Math.max(0,y-x*gx-z*gz+Math.hypot(gx,gz))/(upright?20:14);
  pitch=Math.max(pitch,Math.atan(slope)+Math.asin(Math.min(.9,offset/Math.hypot(1,slope)))+.115);
 }
 const bounds=[];
 for(const {center,ring} of cells)for(let k=0;k<6;k++){
  const a=ring[k],b=ring[(k+1)%6];
  clear(center,a,b);clear(ring[(k+5)%6],a,b);
  bounds.push([a[0],a[2],a[1]]);
 }
 const surface={key,mesh,cells,ground,pitch,bounds};saved.set(upright,surface);return surface;
}