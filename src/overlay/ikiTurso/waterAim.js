const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const normalize = v => { const length=Math.hypot(...v)||1; return v.map(n=>n/length); };
const turn = radians => Math.atan2(Math.sin(radians),Math.cos(radians));
const clamp = (n,min,max) => Math.min(max,Math.max(min,n));
const yawOf = ([x,,z]) => Math.atan2(x,z);
const pitchOf = ([x,y,z]) => Math.atan2(y,Math.hypot(x,z));

export function aimWaterSkull(restTransform, muzzleAxis, head, lip, target, weight) {
  if (!target || weight<=0) return restTransform;
  const up=[0,1,0];
  const restForward=normalize(restTransform(muzzleAxis));
  const restYaw=yawOf(restForward), restPitch=pitchOf(restForward);
  const localRight=normalize(cross(up,muzzleAxis)), localUp=cross(muzzleAxis,localRight);

  function aimFrom(lipOffset) {
    const direction=target.map((n,i)=>n-head[i]-lipOffset[i]);
    // Keep the skull upright and limit how far it can turn relative to its resting neck.
    const yaw=restYaw+weight*clamp(turn(yawOf(direction)-restYaw),-2.25,2.25);
    const pitch=restPitch+weight*(clamp(pitchOf(direction),-.70,.25)-restPitch);
    const forward=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];
    const right=[Math.cos(yaw),0,-Math.sin(yaw)];
    const vertical=cross(forward,right);
    return v=>{
      const x=dot(v,localRight), y=dot(v,localUp), z=dot(v,muzzleAxis);
      return right.map((n,i)=>n*x+vertical[i]*y+forward[i]*z);
    };
  }

  const first=aimFrom(restTransform(lip));
  return aimFrom(first(lip));
}
