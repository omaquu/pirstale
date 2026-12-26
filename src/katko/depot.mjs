import {lvl} from './plant.mjs';
// Minutes by destination level. Production time caps do not shorten a construction deadline.
const schedule={
 castle:[30,120,360,720,1440,2880],dock:[30,60,120,240,480,960],
 grove:[30,60,120,240,480,960],smelt:[60,120,240,480,960,1440],
 cook:[45,90,180,360,720,1440],brew:[90,180,360,540,1080,1800],
 forge:[180,360,540,900,1440,2160],rune:[360,540,720,1080,1440,2160],
 flame:[720,900,1080,1440,1800,2880],frost:[1440,1620,1800,2160,2880,4320]
};
export const buildTime=(k,n)=>schedule[k][n-1]*60000;
export function remaining(ms){const n=Math.max(0,Math.ceil(ms/1000)),d=Math.floor(n/86400),h=Math.floor(n/3600)%24,m=Math.floor(n/60)%60,s=n%60;
 return [d?d+' vrk':'',h?h+' h':'',m?m+' min':'',n<3600&&s?s+' s':''].filter(Boolean).join(' ')||'Valmis';}
export const autoCost={gold:12,ingots:2,crystal:1};
export const capacity=(g,k)=>4+2*lvl(g,k);
export const lots=(g,k)=>g.bins[k]?.lots||0;
export const full=(g,k)=>!g.collectors[k]&&lots(g,k)>=capacity(g,k);
export function shelve(g,k,out){
 const bin=g.bins[k]??={lots:0,out:{}};
 for(const [id,n] of Object.entries(out))bin.out[id]=(bin.out[id]||0)+n;
 bin.lots++;
}
