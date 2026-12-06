const smooth=(a,b,t)=>{
  const p=Math.max(0,Math.min(1,(t-a)/(b-a)));
  return p*p*(3-2*p);
};
const fade=(time,a,b,c,d)=>smooth(a,b,time)*(1-smooth(c,d,time));
export function actionState(time,clip='intro') {
  return {
    wake:clip==='intro'?smooth(.0,2.9,time):1,
    strike:clip==='bite'?fade(time,.57,1.12,1.2,2.65):0,
    lift:clip==='sweep'||clip==='attack'?fade(time,.13,1.22,3.2,4.76):0,
    death:clip==='death'?smooth(1.05,4.65,time):0
  };
}
