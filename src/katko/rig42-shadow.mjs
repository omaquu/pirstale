// LuuPaja 0.44 · gallery only. The arena uses its existing sun depth pass.
export function project35([x,y,z],yaw,pitch,scale){
 const a=Math.cos(yaw),b=Math.sin(yaw);
 return [.5+scale*(a*x-b*z),.5-scale*(Math.cos(pitch)*y-Math.sin(pitch)*(b*x+a*z))];
}
export function cast35(ctx,screen,side,floor,pitch,scale,strength){
 const {width:W,height:H}=ctx.canvas,k=Math.min(W,H)*scale;
 const mid=H*.5-floor*Math.cos(pitch)*k;
 const ratio=Math.max(.035,Math.sin(pitch)),span=k*3.6;
 ctx.save();ctx.translate(W/2,mid);ctx.globalAlpha=strength;
 ctx.scale(1,ratio);ctx.filter=`blur(${Math.max(.5,k*.016)}px)`;
 ctx.drawImage(screen,0,0,side,side,-span/2,-span/2,span,span);
 ctx.restore();
}
