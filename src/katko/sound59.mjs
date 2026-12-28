// Short original interface sounds, never part of the command queue or save.
const cues={
 tap:[[630,250,.046,.048]], move:[[220,108,.095,.15],[460,200,.05,.06,.035]],
 claim:[[970,995,.21,.115],[1590,1550,.32,.055,.052]],
 ready:[[848,850,.24,.082],[1266,1270,.35,.04,.04]],
 build:[[132,60,.13,.17],[365,125,.09,.08,.08]],
 train:[[305,480,.11,.08],[615,640,.14,.045,.06]],
 clash:[[225,59,.16,.12],[860,290,.09,.041]],
 error:[[126,86,.12,.064]],
};
const storage='pirstale:katko:sound59';
let ctx,bus,last=-Infinity,muted=false;
const live=new Set();
try {muted=localStorage.getItem(storage)==='off'}catch{}
export const soundOn59=()=>!muted;
export function unlock59(){
 if(muted || document.hidden)return;
 try {
   if(!ctx){ctx=new AudioContext();bus=ctx.createGain();bus.gain.value=.45;bus.connect(ctx.destination)}
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});
 }catch{ /* audio unavailable: leave visual feedback enabled */ }
}
function silence(){
 for(const source of live){try{source.stop()}catch{}}
 live.clear();
}
if(typeof document!=='undefined'){
 document.addEventListener('visibilitychange',()=>{if(document.hidden)silence()});
 window.addEventListener('pagehide',()=>{silence();ctx?.close().catch(()=>{});ctx=bus=null;last=-Infinity});
}
export function toggle59(){
 muted=!muted;
 try{localStorage.setItem(storage,muted?'off':'on')}catch{}
 if(muted)silence();else{unlock59();cue59('ready')}
}
export function cue59(kind){
 if(!bus||muted||document.hidden||!cues[kind])return;
 const now=ctx.currentTime;
 if(kind==='tap' && now-last<.07)return;
 last=now;
 if(kind==='claim'||kind==='ready')silence();
 for(const [hz,target,duration,volume,delay=0] of cues[kind]){
   if(live.size>=8)break;
   const tone=ctx.createOscillator(),gain=ctx.createGain(),t=now+delay;
   tone.type=kind==='build'||kind==='move'?'triangle':'sine';
   tone.frequency.setValueAtTime(hz,t);tone.frequency.exponentialRampToValueAtTime(target,t+duration);
   gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(volume,t+.005);
   gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
   tone.connect(gain);gain.connect(bus);live.add(tone);
   tone.onended=()=>{live.delete(tone);tone.disconnect();gain.disconnect()};
   tone.start(t);tone.stop(t+duration+.01);
 }
}
export function feedback59(old,g,k,finished){
 if(!g.strategy46)return;
 const q=g.chronicle,prev=old?.chronicle;
 if(k==='claim40')return cue59('claim');
 if(q&&prev&&Object.keys(q.done).some(id=>q.done[id]&&!prev.done[id]))return cue59('ready');
 if(finished||k==='build'||k==='build46')return cue59('build');
 if(['hire46','enlist43','recruit','promote46'].includes(k))return cue59('train');
 if(['transfer43','swap43','guard42','scout42','load51','unload51','travel'].includes(k))return cue59('move');
 if(['fight','act','assault'].includes(k))cue59('clash');
}
