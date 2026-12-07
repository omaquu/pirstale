import type { GaussianModel } from '../GaussianActor'

export type Vec = [number, number, number]
export const tau = Math.PI * 2
const goldenAngle = Math.PI * (3 - Math.sqrt(5))
export function normalize([x, y, z]: Vec): Vec {
  const size = Math.hypot(x, y, z) || 1
  return [x / size, y / size, z / size]
}
function cross(a: Vec, b: Vec): Vec {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}
export function lerp(a: Vec, b: Vec, t: number): Vec {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

/** Store the geometric normal in model space and orient the thin Gaussian axis along it. */
export class Surface {
  private points: number[] = []
  private skin: number[] = []
  private normals: number[] = []
  private rotations: number[] = []
  private shapes: number[] = []
  shape: 0|1 = 0
  joint = 0

  dot(p: Vec, normal: Vec, radius: number, colour: number, light = 1, thickness = .48, shape = this.shape) {
    const n = normalize(normal)
    const w = Math.sqrt((1 + n[1]) * .5)
    this.rotations.push(...(w > .00001 ? [n[2] / (2 * w), 0, -n[0] / (2 * w), w] : [1, 0, 0, 0]))
    const variation = light * (.965 + .035 * Math.sin(this.skin.length * 52.11))
    this.points.push(...p, radius, radius * thickness, radius,
      (colour >> 16) / 255 * variation, ((colour >> 8) & 255) / 255 * variation, (colour & 255) / 255 * variation, .96)
    this.skin.push(this.joint)
    this.shapes.push(shape)
    this.normals.push(...n)
  }

  oval(center: Vec, axes: Vec, colour: number, spacing = .037) {
    const [a, b, c] = axes
    const area = 4 * Math.PI * ((a*b + b*c + c*a) / 3)
    const count = Math.max(24, Math.ceil(area / (spacing * spacing)))
    for (let i = 0; i < count; i++) {
      const y = 1 - 2 * (i + .5) / count, r = Math.sqrt(1 - y * y), theta = i * goldenAngle
      const x = r * Math.cos(theta), z = r * Math.sin(theta)
      this.dot([center[0]+a*x, center[1]+b*y, center[2]+c*z], [x/a, y/b, z/c], spacing * .87, colour)
    }
  }

  tube(path: (t: number) => Vec, radius: (t: number) => number, colour: number | ((t: number, a: number) => number), spacing = .035, shapeAt?: (t:number,angle:number)=>0|1) {
    let length = 0, prev = path(0)
    for (let i=1; i<=12; i++) {
      const p=path(i/12)
      length += Math.hypot(p[0]-prev[0],p[1]-prev[1],p[2]-prev[2])
      prev=p
    }
    const rings = Math.max(2, Math.ceil(length/spacing))
    for (let i=0; i<=rings; i++) {
      const t=i/rings, p=path(t), lo=path(Math.max(0,t-.001)), hi=path(Math.min(1,t+.001))
      const dir=normalize([hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2]])
      const u=normalize(cross(dir,Math.abs(dir[2])>.94?[1,0,0]:[0,0,1]))
      const v=cross(dir,u), r=radius(t), count=Math.max(4,Math.ceil(tau*r/spacing))
      for(let j=0;j<count;j++){
        const a=tau*(j+.5*(i%2))/count, c=Math.cos(a), s=Math.sin(a)
        const n:Vec=[u[0]*c+v[0]*s,u[1]*c+v[1]*s,u[2]*c+v[2]*s]
        this.dot([p[0]+n[0]*r,p[1]+n[1]*r,p[2]+n[2]*r],n,spacing*.85,typeof colour==='number'?colour:colour(t,a),1,.48,shapeAt?.(t,a) ?? this.shape)
      }
    }
  }

  rod(a:Vec,b:Vec,r:number,colour:number,spacing=.04){
    this.tube(t=>lerp(a,b,t),()=>r,colour,spacing)
  }

  finish(jointCount:number):GaussianModel {
    return {points:Float32Array.from(this.points),skin:Float32Array.from(this.skin),normals:Float32Array.from(this.normals),
      rotations:Float32Array.from(this.rotations),shapes:Uint8Array.from(this.shapes),jointCount}
  }
}
