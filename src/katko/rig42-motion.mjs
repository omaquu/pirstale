// Replay-local animation only. Never advance a clip from a draw count: the
// sun, camera, skipped-frame launch socket and both teams sample one clock.
const smooth=t=>(t=Math.min(1,Math.max(0,t)),t*t*(3-2*t));
const cue=(clip,time,mix=1)=>({clip,time,mix});
// Ordered workbench strike poses. The combat FIFO still owns every contact.
const impact=[.30,.41,.36,.50,.38,.39,.53,.49,.41,.39,.48,.33,.47,.435,.45,.48,.42,.43,.42,.52,.49,.43,.46,.42];
export const yaw42=id=>id===8||id===21?-Math.PI/2:0;
export function step42(id,p,step,count){
 // The first and last turns are planted. Let the unfurled body follow the
 // middle part of the route, then wind it back in before turning at the stop.
 if(id===8){
  const u=Math.min(1,Math.max(0,(p-.055)/.89)),edge=.35;
  if(u<edge||u>1-edge)return cue('uncoil',Math.min(u,1-u)/edge);
  return cue('walk',((u-edge)/(1-2*edge)*Math.max(1,Math.round(count/3)))%1);
 }
 const cycles=Math.max(1,Math.round(.7+count*.49));
 return cue('walk',(step/count*cycles)%1,smooth(p/.1)*smooth((1-p)/.11));
}
function align(p,t,at,end=1){return p<at?t*p/at:t+(1-t)*(p-at)/(end-at)}
export function strike42(id,p,near,events=[],brace=false){
 const mix=smooth(p/.08)*smooth((1-p)/.12);
 if(id>=24)return cue(brace?'return':'attack',p,mix);
 if(brace)return cue(id===7?'cast':'return',p,mix);
 const touch=events[0]?.local??.43;
 if(id===3&&!near)return cue('cast',align(p,.41,touch),mix);
 if(id===1&&near)return cue('dive',align(p,.5,touch),mix);
 // The jaws meet at .49. Let the ward grow out of the closed bite instead
 // of showing a second bite or inferring damage from the shield animation.
 if(id===7){
  const ward=events.find(e=>e.op==='ward')?.local??.62;
  if(p>touch+1e-6){
   const cast=cue('cast',align(p-touch,.36,ward-touch,1-touch),mix);
   const fade=smooth((p-touch)/(ward-touch));
   if(fade>=1)return cast;
   const bite=cue('attack',align(p,.49,touch));
   return fade<.5?{...bite,from:cast,mix:1-fade}:{...cast,from:bite,mix:fade};
  }
  if(Math.abs(p-touch)<1e-6)return cue('attack',.49);
 }
 const t=impact[id];
 // Keep both beats in the same take even if the second hit is lethal.
 const first=id===13?touch-.24:touch;
 if((id===0||id===13)&&p>first&&events[1]?.op==='hit'){
  const second=(events[1].local??.555)-(id===13?.24:0);
  return cue('attack',p<second?t+.23*(p-first)/(second-first):t+.23+(1-t-.23)*(p-second)/(1-second),mix);
 }
 return cue('attack',align(p,t,first),mix);
}
// Points are local to the authored bind, before joint, heading and lens.
const sockets={
 1:[1,[.393,.235,0]],3:[1,[.32,.29,0]],4:[15,[-.10,.131,-.19]],
 6:[22,[-.046,.175,0]],7:[4,[.425,.012,0]],8:[1,[0,.237,.363]],
 11:[1,[.342,.297,0]],13:[10,[-.075,.185,0]],15:[1,[.391,-.064,0]],
 18:[1,[.344,.316,0]],21:[1,[0,.147,.068]],23:[1,[.402,.152,0]]
};
export function socket42(doc,pose){
 if(doc.socket)return pose.point(...doc.socket);
 const socket=sockets[doc.id];
 if(socket)return pose.point(...socket);
 const [x,y,z]=doc.bones[1].p;return pose.point(1,[x+.084,y+.022,z]);
}
