import { ikiTursoCombat } from '../../cards/ikiTursoCombat.mjs';

export const timing = {
  emergence:1.55,
  climbStart:1.72,
  climbEnd:8.10,
  roar:8.70,
  jet:9.18,
  jetDuration:.85,
  settle:10.45,
  duration:13.6
};
export const fallTiming={crack:1.03,fracture:1.87,fall:2.12,lost:5.18,treasure:5.65,chestOpen:7.2,duration:8.7};
export const chestRiseEnd = 6.32
export const seaChestLid = age => 1.72 * cue(age, chestRiseEnd, fallTiming.chestOpen)
export const biteTiming={coil:.66,contact:1.22,release:1.46,duration:3.3};
export const biteTarget={x:-.78,height:-.14,z:3.26};
export const sweepTiming={
  lean:0,start:ikiTursoCombat.sweep.impact[0]/1000,end:ikiTursoCombat.sweep.impact.at(-1)/1000,
  return:4.30,settle:7.45,duration:ikiTursoCombat.sweep.duration/1000
};
export const seaFormation=Array.from({length:5},(_,i)=>{
  const angle=(i-2)*.34;
  return {angle,x:4.75*Math.sin(angle),z:1.48+4.05*Math.cos(angle)};
});

// Shared by the airborne lantern beam and its reflection on the Gaussian sea.
export const beaconBearing=time=>.7+time*.39;
const mix=(a,b,t)=>a+(b-a)*t;
export function ease(value) {
  const t=Math.max(0,Math.min(1,value));
  return t*t*(3-2*t);
}
export function cue(time,start,end) {
  return ease((time-start)/(end-start));
}
export function sweepAngle(time) {
  return sweepTrack(time);
}

const introShots=[
  {time:0,yaw:.18,elevation:.105,distance:14.5,focus:[-.35,2.38,.67]},
  {time:1.55,yaw:-.27,elevation:.13,distance:9.55,focus:[-1.42,1.10,1.20]},
  {time:2.73,yaw:-.16,elevation:.15,distance:10.9,focus:[-.81,2.33,.81]},
  {time:5.25,yaw:.03,elevation:.19,distance:12.9,focus:[-.35,3.71,.32]},
  {time:8.15,yaw:-.43,elevation:.163,distance:16.8,focus:[-.44,4.38,.35]},
  {time:9.32,yaw:-.51,elevation:.13,distance:20.3,focus:[-.96,6.20,.52]},
  {time:10.98,yaw:-.54,elevation:.133,distance:20.6,focus:[-.90,6.24,.47]},
  {time:11.72,yaw:-.61,elevation:.16,distance:18.1,focus:[-.69,5.24,.35]},
  {time:13.6,yaw:-.64,elevation:.17,distance:16.8,focus:[-.48,4.6,.30]}
];

const attackShots=[
  {time:0,yaw:-.64,elevation:.17,distance:15.0,focus:[-.64,5.08,.87]},
  {time:.65,yaw:-.38,elevation:.15,distance:11.2,focus:[-1.24,6.45,1.87]},
  {time:1.58,yaw:-.14,elevation:.11,distance:14.3,focus:[-3.63,6.81,2.64]},
  {time:2.55,yaw:-.43,elevation:.15,distance:15.7,focus:[-2.06,5.48,1.29]},
  {time:3.85,yaw:-.64,elevation:.17,distance:16.8,focus:[-.48,4.6,.30]}
];

const biteShots=[
  {time:0,yaw:-.64,elevation:.17,distance:16.5,focus:[-.48,4.6,.30]},
  {time:.60,yaw:-1.17,elevation:.13,distance:15.5,focus:[-.61,4.71,.68]},
  {time:1.15,yaw:-1.35,elevation:.27,distance:13.9,focus:[-.31,2.38,1.66]},
  {time:1.62,yaw:-1.38,elevation:.29,distance:13.9,focus:[-.35,2.29,1.85]},
  {time:3.3,yaw:-.64,elevation:.17,distance:16.5,focus:[-.48,4.6,.30]}
];
const sweepShots=[
  {time:0,yaw:-.54,elevation:.22,distance:17.2,focus:[-.32,3.94,.55]},
  {time:1.42,yaw:-.73,elevation:.33,distance:17.1,focus:[-.31,3.37,-.33]},
  {time:2.19,yaw:-.58,elevation:.29,distance:16.1,focus:[-.93,2.92,1.02]},
  {time:2.62,yaw:-.48,elevation:.29,distance:15.1,focus:[-.50,2.48,1.97]},
  {time:3.54,yaw:-.39,elevation:.31,distance:15.1,focus:[-.16,2.42,2.16]},
  {time:4.91,yaw:-.65,elevation:.32,distance:17.1,focus:[-.18,3.19,-.12]},
  {time:6.15,yaw:-.54,elevation:.22,distance:17.2,focus:[-.32,3.94,.55]}
];

const diveShots=[
  {time:0,yaw:-.64,elevation:.17,distance:16.8,focus:[-.48,4.60,.30]},
  {time:2.7,yaw:-.49,elevation:.20,distance:17.8,focus:[-2.45,3.34,.83]},
  {time:5.22,yaw:-.25,elevation:.15,distance:16.4,focus:[-6.02,1.45,-.08]},
  {time:6.85,yaw:.02,elevation:.17,distance:16.4,focus:[-6.02,1.77,.58]},
  {time:8.25,yaw:-.09,elevation:.18,distance:16.2,focus:[-4.37,1.78,1.62]},
  {time:9.75,yaw:-.26,elevation:.19,distance:15.6,focus:[-2.0,2.29,1.19]},
  {time:12.7,yaw:-.46,elevation:.17,distance:16.1,focus:[-.93,4.23,.57]},
  {time:16,yaw:-.64,elevation:.17,distance:16.8,focus:[-.48,4.6,.30]}
];

const deathShots=[
  {time:0,yaw:-.64,elevation:.17,distance:16.5,focus:[-.37,4.35,.30]},
  {time:1.62,yaw:-.50,elevation:.15,distance:13.9,focus:[-.23,3.64,.32]},
  {time:2.64,yaw:-.28,elevation:.18,distance:15.3,focus:[-.25,3.03,.82]},
  {time:4.05,yaw:-.24,elevation:.25,distance:15.0,focus:[-1.42,1.74,2.38]},
  {time:5.68,yaw:-.23,elevation:.19,distance:10.4,focus:[.02,1.26,.66]},
  {time:8.7,yaw:.04,elevation:.25,distance:7.9,focus:[0,1.08,.40]}
];

export const clips={
  intro:{label:'Intro',duration:timing.duration,shots:introShots,
    jet:{start:timing.jet,duration:timing.jetDuration,speed:5.85,gravity:4.52,life:1.57},
    impacts:[{time:1.31,x:-2.02,z:1.59,strength:1}]},
  attack:{label:'Vesihyökkäys',duration:3.85,shots:attackShots,
    jet:{start:1.08,duration:.64,speed:11.4,gravity:3.32,life:1.03},impacts:[]},
  dive:{label:'Sukellus ja paluu',duration:ikiTursoCombat.dive.duration/1000,shots:diveShots,jet:null,impacts:[]},
  death:{label:'Kuolema ja aarre',duration:fallTiming.duration,shots:deathShots,jet:null,
    impacts:[{time:3.02,x:.39,z:.64,strength:1.28},
      {time:4.05,x:-3.24,z:5.44,strength:1.58}]},
  bite:{label:'Puremaisku',duration:biteTiming.duration,shots:biteShots,jet:null,
    impacts:[{...biteTarget,time:biteTiming.contact,strength:.72}]},
  sweep:{label:'Pääpyyhkäisy 180°',duration:sweepTiming.duration,shots:sweepShots,jet:null,
    impacts:[{time:sweepTiming.start+.35,x:-1.65,z:5.59,strength:.54},
      {time:sweepTiming.end-.30,x:1.32,z:5.42,strength:.43}]}
};

function timeline(keys) {
  const rates=keys.slice(1).map(([time,value],i)=>(value-keys[i][1])/(time-keys[i][0]));
  const slopes=keys.map((_,i)=>i===0||i===keys.length-1 ? 0 : 2/(1/rates[i-1]+1/rates[i]));
  return time=>{
    const index=keys.findIndex(([at])=>time<at);
    if (index<=0) return keys[index===0?0:keys.length-1][1];
    const [start,a]=keys[index-1], [end,b]=keys[index], length=end-start;
    const t=(time-start)/length, squared=t*t, cubed=squared*t;
    return mix(a,b,3*squared-2*cubed)+length*(slopes[index-1]*(cubed-2*squared+t)+slopes[index]*(cubed-squared));
  };
}

const sweepTrack=timeline(ikiTursoCombat.sweep.impact.map((ms,i,times)=>[ms/1000,Math.PI*(i/(times.length-1)-.5)]));
export const diveProgress=timeline([
  [0,1],[.50,1.035],[1.60,1.16],[2.65,1.34],[3.55,1.53],[4.67,1.89],[5.55,2.025],
  ...ikiTursoCombat.dive.impact.map((ms,i,times)=>[ms/1000,2.12+.60*i/(times.length-1)]),
  [8.77,2.87],[9.78,3.18],[10.78,3.38],[12.15,3.90],[clips.dive.duration,4.38],
]);

export function filmCamera(time,clip='intro') {
  const {shots}=clips[clip];
  for (let i=1;i<shots.length;i++) {
    const b=shots[i];
    if (time>b.time) continue;
    const a=shots[i-1],s=cue(time,a.time,b.time);
    return {
      yaw:mix(a.yaw,b.yaw,s),elevation:mix(a.elevation,b.elevation,s),
      distance:mix(a.distance,b.distance,s),focus:a.focus.map((n,j)=>mix(n,b.focus[j],s))
    };
  }
  return shots.at(-1);
}
