export const BEACON_REACH=15.3;
export const BEACON_SLOPE=.032;
export const BEACON_HEIGHT=5.67;

export function beaconReach(pose, body, head, angle) {
  const c=Math.cos(angle),s=Math.sin(angle),inverseLength=1/Math.hypot(1,BEACON_SLOPE);
  let end=BEACON_REACH;
  function occlude(proxy) {
    const [x,y,z]=proxy.p;
    const base=16*Math.floor(proxy.joint), blend=proxy.joint%1;
    const at=i=>{
      const m=base+i;
      const value=offset=>pose[m+offset]*x+pose[m+offset+4]*y+pose[m+offset+8]*z+pose[m+offset+12];
      return blend ? value(0)*(1-blend)+value(16)*blend : value(0);
    };
    const px=at(0),py=at(1)-BEACON_HEIGHT,pz=at(2);
    const along=(px*c+py*BEACON_SLOPE+pz*s)*inverseLength;
    if (along<.45 || along>end+1) return;
    const distance2=px*px+py*py+pz*pz-along*along;
    const blocker=proxy.radius+.055+.025*along;
    if (distance2>=blocker*blocker) return;
    end=Math.min(end,Math.max(.63,(along-Math.sqrt(blocker*blocker-distance2))*inverseLength));
  }
  for (const point of body) occlude(point);
  for (const point of head) occlude(point);
  return end;
}
