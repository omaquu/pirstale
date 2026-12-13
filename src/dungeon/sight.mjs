import { smooth,clamp } from './movement.mjs'

// Projected pixel coordinates on the isometric ground, with the vertical axis uncompressed.
export const tilt=27/52
export const radius=265
export const tileKey=(x,y)=>1000*x+y
export function sightGrid(tiles,count) {
  const ranges=new Float32Array(count),dx=new Float32Array(count),dy=new Float32Array(count)
  for(let i=0;i<count;i++) {
    const a=2*Math.PI*i/count
    dx[i]=(Math.cos(a)+Math.sin(a))/104
    dy[i]=(Math.sin(a)-Math.cos(a))/104
  }
  return (x,y)=>{
    const u=(x+y)/104,v=(y-x)/104
    for(let i=0;i<count;i++) {
      let distance=0
      for(;distance<radius;distance+=6) {
        if(!tiles.has(tileKey(Math.round(u+distance*dx[i]),Math.round(v+distance*dy[i])))) break
      }
      ranges[i]=Math.min(distance,radius)
    }
    return ranges
  }
}
export function rangeAt(ranges,angle) {
  const n=ranges.length,t=(angle/(2*Math.PI)+1)*n,i=Math.floor(t),u=t-i
  return ranges[i%n]*(1-u)+ranges[(i+1)%n]*u
}
export function visibility(distance,wall) {
  const edge=1-smooth((distance-64)/(radius-64))
  // Allow the near face of a wall to catch light, then stop before the next chamber.
  return clamp(edge*(1-smooth((distance-wall-12)/85)))
}
