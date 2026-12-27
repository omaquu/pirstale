import {lines} from './data.mjs';
import {keepHours46,space46} from './economy46.mjs';
import {lvl} from './plant.mjs';
// Minutes by destination level. Production time caps do not shorten a construction deadline.
const schedule={
 castle:[60,120,480,960,1920,3840],dock:[60,120,240,480,960,1440],
 grove:[60,120,240,480,960,1440],smelt:[120,240,480,960,1440,2160],
 cook:[120,240,480,960,1440,2160],brew:[180,360,540,1080,1800,2520],
 forge:[240,480,720,1080,1440,2160],rune:[360,540,720,1080,1440,2160],
 flame:[720,900,1080,1440,1800,2880],frost:[1440,1620,1800,2160,2880,4320]
};
export function buildTime(k,n,g){
 if(!g?.strategy46 || n===1)return schedule[k][n-1]*60000;
 if(k==='castle')return keepHours46(n)*3600000;
 return (schedule[k][0]+[0,0,360,1440,4320,10080][n])*60000;
}
export const cycleTime=(g,ticks)=>`${5*ticks} ${g.strategy46?'min':'s'}`;
export function remaining(ms){const n=Math.max(0,Math.ceil(ms/1000)),d=Math.floor(n/86400),h=Math.floor(n/3600)%24,m=Math.floor(n/60)%60,s=n%60;
 return [d?d+' vrk':'',h?h+' h':'',m?m+' min':'',n<3600&&s?s+' s':''].filter(Boolean).join(' ')||'Valmis';}
export const autoCost={gold:12,ingots:2,crystal:1};
export const collectorCost=g=>g.strategy46?{gold:72,ore:16,crystal:2,food:12}:autoCost;
export const capacity=(g,k)=>4+2*lvl(g,k);
export const lots=(g,k)=>g.bins[k]?.lots||0;
export function full(g,k){
 if(!g.collectors[k])return lots(g,k)>=capacity(g,k);
 if(!g.strategy46)return false;
 // A paid batch waits intact if another source filled the store in transit.
 const job=g.jobs[k];
 if(job)return Object.entries(job).some(([id,n])=>space46(g,id)<n);
 if(k==='dock')return !space46(g,'ore')&&!space46(g,'shards');
 return Object.entries(lines[k][3]).some(([id,n])=>space46(g,id)<n);
}
export function shelve(g,k,out){
 const bin=g.bins[k]??={lots:0,out:{}};
 for(const [id,n] of Object.entries(out))bin.out[id]=(bin.out[id]||0)+n;
 bin.lots++;
}