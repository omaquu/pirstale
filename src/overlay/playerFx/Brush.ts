import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Matrix4, Vector3 } from 'three'
import type { Camera, Mesh } from 'three'

const colors = new Map<number, Color>()
const tau = Math.PI * 2

/** A single, double-sided triangle batch. Positions and RGBA are rewritten
 * in place. Scratch points are valid until the next reset, not across frames. */
export class Brush {
  readonly geometry = new BufferGeometry()
  readonly right = new Vector3(1,0,0)
  readonly up = new Vector3(0,1,0)
  readonly view = new Vector3(0,0,1)
  private readonly inverse = new Matrix4()
  private readonly normal = new Vector3()
  private readonly positions: BufferAttribute
  private readonly colors: BufferAttribute
  private readonly pool: Vector3[] = []
  private cursor = 0
  private count = 0
  opacity = 1
  brightness = 1
  constructor(triangles = 640) {
    this.positions = new BufferAttribute(new Float32Array(triangles * 9), 3).setUsage(DynamicDrawUsage)
    this.colors = new BufferAttribute(new Float32Array(triangles * 12), 4).setUsage(DynamicDrawUsage)
    this.geometry.setAttribute('position', this.positions)
    this.geometry.setAttribute('color', this.colors)
    this.geometry.setDrawRange(0, 0)
  }
  reset(mesh: Mesh, camera: Camera, alpha = 1, brightness = 1) {
    this.count = this.cursor = 0
    this.opacity = alpha
    this.brightness = brightness
    mesh.updateWorldMatrix(true, false)
    this.inverse.copy(mesh.matrixWorld).invert().multiply(camera.matrixWorld)
    this.right.setFromMatrixColumn(this.inverse,0).normalize()
    this.up.setFromMatrixColumn(this.inverse,1).normalize()
    this.view.setFromMatrixColumn(this.inverse,2).normalize()
  }
  finish() {
    this.geometry.setDrawRange(0, this.count)
    if (!this.count) return
    this.positions.clearUpdateRanges()
    this.positions.addUpdateRange(0, this.count * 3)
    this.colors.clearUpdateRanges()
    this.colors.addUpdateRange(0, this.count * 4)
    this.positions.needsUpdate = this.colors.needsUpdate = true
  }
  point(x = 0, y = 0, z = 0) {
    const v = this.pool[this.cursor] ?? (this.pool[this.cursor] = new Vector3())
    this.cursor++
    return v.set(x,y,z)
  }
  offset(o: Vector3, x: number, y: number, z: number) {
    return this.point(o.x+x,o.y+y,o.z+z)
  }
  screen(o: Vector3, x: number, y: number) {
    return this.point().copy(o).addScaledVector(this.right,x).addScaledVector(this.up,y)
  }
  private vertex(p: Vector3, rgb: number, alpha: number) {
    let c = colors.get(rgb)
    if (!c) colors.set(rgb, c = new Color(rgb))
    const i = this.count++, k = this.brightness
    this.positions.setXYZ(i, p.x, p.y, p.z)
    this.colors.setXYZW(i, c.r*k, c.g*k, c.b*k, Math.min(1,alpha*this.opacity))
  }
  triangle(a: Vector3, b: Vector3, c: Vector3, color: number, alpha = 1, tip = color, fade = alpha) {
    if (this.count+3 > this.positions.count) return
    this.vertex(a,color,alpha); this.vertex(b,color,alpha); this.vertex(c,tip,fade)
  }
  stroke(a: Vector3, b: Vector3, base: number, end: number, color: number, alpha = 1, tip = color, fade = alpha) {
    const n = this.normal.subVectors(b,a).cross(this.view).normalize()
    const left = this.point().copy(a).addScaledVector(n,base)
    const right = this.point().copy(a).addScaledVector(n,-base)
    const edge = this.point().copy(b).addScaledVector(n,end)
    this.triangle(left,right,edge,color,alpha,tip,fade)
    if (end) this.triangle(edge,this.point().copy(b).addScaledVector(n,-end),right,tip,fade,color,alpha)
  }
  star(o: Vector3, size: number, color: number, alpha = 1) {
    this.stroke(o,this.screen(o,0,size),.21*size,0,color,alpha)
    this.stroke(o,this.screen(o,0,-size),.21*size,0,color,alpha)
    this.stroke(o,this.screen(o,size*.75,0),.18*size,0,color,alpha)
    this.stroke(o,this.screen(o,-size*.75,0),.18*size,0,color,alpha)
  }
  disc(o: Vector3, radius: number, color: number, alpha: number, ground = false, edge = 0) {
    let last = ground ? this.offset(o,radius,0,0) : this.screen(o,radius,0)
    for (let i=1;i<=16;i++) {
      const a=i*tau/16, x=radius*Math.cos(a), y=radius*Math.sin(a)
      const next = ground ? this.offset(o,x,0,y) : this.screen(o,x,y)
      this.triangle(last,next,o,color,edge,color,alpha)
      last = next
    }
  }
  ring(o: Vector3, radius: number, width: number, color: number, alpha: number, start = 0, span = tau, pitch = 0) {
    const steps = Math.ceil(32*span/tau)
    let prev = this.point(), inner = this.point()
    for (let i=0;i<=steps;i++) {
      const a=start+span*i/steps, x=Math.cos(a), z=Math.sin(a)*Math.cos(pitch), y=Math.sin(a)*Math.sin(pitch)
      const next = this.offset(o,x*radius,y*radius,z*radius)
      const rim = this.offset(o,x*(radius-width),y*(radius-width),z*(radius-width))
      if (i) {
        this.triangle(prev,inner,next,color,alpha)
        this.triangle(inner,next,rim,color,alpha)
      }
      prev=next; inner=rim
    }
  }
}
