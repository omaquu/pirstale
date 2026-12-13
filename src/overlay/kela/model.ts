import { Surface, tau, type Vec } from '../minotaur/geometry'
import { seaBuoyPositions, seaRadii } from '../ikiTurso/SeaFloatMotion'
import { tableSlotTransform } from '../formation'

const ink = 0x112430, iron = 0x294854, brass = 0xe7a857, ivory = 0xffe6b7, scarlet = 0xe72e3d
const jade = 0x319c99, paper = 0xfff4d0, cherry = 0x8d1c38, mint = 0x80e7c2

// Closed, normal-aligned faces. Sample thin rails more tightly than large panels.
class Press extends Surface {
  block(center: Vec, size: Vec, color: number, step = .105) {
    for (let a = 0; a < 3; a++) {
      const u = (a + 1) % 3, v = (a + 2) % 3
      const pitch = Math.min(step, Math.min(size[u], size[v]) * 1.4)
      const w = Math.ceil(size[u] / pitch), h = Math.ceil(size[v] / pitch)
      for (const sign of [-1, 1]) {
        const n: Vec = [0, 0, 0]
        n[a] = sign
        const p: Vec = [...center]
        p[a] += sign * size[a] / 2
        for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) {
          p[u] = center[u] + ((i + .5) / w - .5) * size[u]
          p[v] = center[v] + ((j + .5) / h - .5) * size[v]
          this.dot(p, n, Math.max(size[u] / w, size[v] / h) * .79, color, 1 + .10 * n[1] + .04 * n[2], .14, 1)
        }
      }
    }
  }
  line(a: Vec, b: Vec, width: number, color: number, normal: Vec = [0, 0, 1]) {
    const count = Math.ceil(Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]) / width)
    for (let i = 0; i <= count; i++) {
      const f = i / count
      this.dot([a[0]+(b[0]-a[0])*f, a[1]+(b[1]-a[1])*f, a[2]+(b[2]-a[2])*f], normal, width * .64, color, 1, .18, 1)
    }
  }
}

export function officeFloor() {
  const s = new Press()
  const [rx, rz] = seaRadii
  const pitch = .109
  const up: Vec = [0, 1, 0]
  const rows = Math.floor(rz / pitch), columns = Math.floor(rx / pitch)
  for (let row = -rows; row <= rows; row++) for (let col = -columns; col <= columns; col++) {
    const x = col * pitch, z = row * pitch
    const r = Math.hypot(x / rx, z / rz)
    if (r > 1) continue
    const tile = (Math.floor(col / 5) + Math.floor(row / 5)) & 1
    const grout = !(row % 5) || !(col % 5)
    const color = r > .97 ? ink : r > .946 ? brass : r > .9 ? iron
      : tile ? 0x36505a : 0x314854
    // A Gaussian writes its centre depth across its footprint. Recess the card lane
    // so the camera-facing half of a tile cannot occlude the thin card plane.
    const recess = z > .15 && r > .53 && r < .93 ? -.078 : 0
    s.dot([x, recess, z], up, pitch * .79, color, (grout ? .86 : 1) * (r < .46 ? .82 : 1), .11, 1)
  }
  for (let i = 0; i < 288; i++) {
    const a = i * tau / 288, x = Math.sin(a), z = Math.cos(a)
    for (let j = 0; j < 8; j++) {
      const lip = j === 1 || j === 6
      const f = lip ? 1.012 : 1
      s.dot([x*rx*f, -.035 - j*.083, z*rz*f], [x,0,z], .074,
        lip ? (j === 1 ? brass : jade) : j === 3 && i % 12 < 3 ? mint : i % 12 ? iron : ink, 1, .16, 1)
    }
  }
  // Inlaid queue markers and the twelve brass ticket guides below the cards.
  for (let i = 0; i < 12; i++) {
    const { position: [x,,z], rotation: [,,a] } = tableSlotTransform(i)
    const dx = Math.sin(a), dz = Math.cos(a)
    for (const side of [-1,1]) {
      const bx = x + dx*.57 + side*dz*.26, bz = z + dz*.57 - side*dx*.26
      s.line([bx,.012,bz],[bx-side*dz*.13,.012,bz+side*dx*.13],.035,brass,up)
    }
    s.dot([x+dx*.6,.013,z+dz*.6], up, .035, mint)
  }
  for (const [x,z] of seaBuoyPositions) {
    const sign = Math.sign(x)
    s.block([x,.11,z],[.45,.22,.46],ink)
    s.rod([x,.22,z],[x,.79,z],.085,brass,.075)
    s.block([x,.79,z],[.36,.1,.36],iron)
    s.oval([x,.96,z],[.15,.22,.15], sign === 1 ? 0x51fff3 : 0xffc054,.065)
    s.block([x,1.17,z],[.29,.065,.29],brass)
    for (let k=0;k<3;k++) {
      const cx = sign*(1.62 + k*.48), cz = -3.27 + k*.49
      const drawers = 5-k
      s.block([cx,drawers*.135,cz],[.52,drawers*.27,.64],ink)
      for (let j=0;j<drawers;j++) {
        const y=.14+j*.27, front=cz+.32+(j===2 && k===1 ? .23 : 0)
        s.block([cx,y,front-.10],[.45,.215,.25],j%2?0x476c76:0x58808a,.088)
        s.line([cx-.075,y,front+.05],[cx+.075,y,front+.05],.051,ivory)
      }
      s.block([cx,drawers*.27+.04,cz],[.4,.08,.51],k===1 ? scarlet : brass)
      s.block([cx,drawers*.27+.115,cz],[.37,.07,.45],paper)
    }
  }
  return s.finish(1)
}

export const joint = { chassis: 0, screen: 1, left: 2, right: 3, receipt: 4, stamp: 5 }
export const stampGrip: Vec = [1.32, 1.36, .34]
export const feeder: Vec = [0, 1.28, .65]

export function decisionPress() {
  const s = new Press()
  // Drawer plinth, double roller case and brass waist.
  s.block([0,.16,0],[1.56,.31,1.06],ink)
  s.block([0,.36,0],[1.43,.14,1],brass)
  s.block([0,.79,0],[1.23,.8,.84],jade)
  s.block([0,1.19,0],[1.45,.32,1.06],ivory)
  s.block([0,1.245,.55],[1.21,.17,.1],ink,.064)
  for (const side of [-1,1]) {
    s.rod([side*.64,.21,.35],[side*.64,1.06,.35],.09,iron,.072)
    s.block([side*.52,.68,.44],[.09,.4,.09],brass)
    s.tube(t => [side * (.5+.4*Math.sin(t*Math.PI)), .54+t*.96, -.4-.27*Math.sin(t*Math.PI)], () => .07, t => Math.floor(t*14)%2 ? iron : ink,.065)
  }
  s.block([0,.78,-.44],[.94,.53,.075],iron)
  for (let i=0;i<4;i++) s.line([-.33,.62+i*.102,-.5],[.33,.62+i*.102,-.5],.045,ink,[0,0,-1])
  s.joint = joint.receipt
  s.block([0,.92,.6],[.6,.68,.05],paper,.072)
  for (let i=0;i<4;i++) s.line([-.19,1.14-i*.075,.65],[i===3?.04:.19,1.14-i*.075,.65],.027,iron)
  for (const d of [-1,1]) s.line([-.11,.74-.085*d,.65],[.11,.74+.085*d,.65],.048,scarlet)

  // CRT face, recessed visor, diagonal warning LEDs and a rotating beacon.
  s.joint = joint.screen
  s.block([0,1.85,-.13],[1.48,.93,.87],iron)
  s.block([0,1.865,.24],[1.76,1.02,.58],ivory,.08)
  s.block([0,1.87,.53],[1.53,.81,.15],jade,.074)
  s.block([0,1.88,.606],[1.4,.67,.11],ink,.069)
  s.block([0,2.4,.04],[.52,.11,.41],ink)
  s.oval([0,2.54,.04],[.185,.225,.185],scarlet,.05)
  s.oval([.045,2.62,.168],[.051,.075,.05],0xffb79d,.032)
  for (const side of [-1,1]) {
    s.line([side*.53,2.025,.69],[side*.14,1.85,.69],.094,scarlet)
    s.line([side*.31,1.87,.704],[side*.31,1.765,.704],.098,0xffbb60)
    s.block([side*.81,1.82,-.24],[.14,.6,.54],jade)
    for (let i=0;i<4;i++) s.line([side*.91,1.68+i*.1,-.39],[side*.91,1.68+i*.1,-.12],.042,ink,[side,0,0])
    s.oval([side*.82,1.45,0],[.24,.23,.26],brass,.075)
    s.joint = side===1 ? joint.right : joint.left
    s.tube(t => [side*(.81+.51*Math.sin(t*Math.PI/2)),1.44+.24*Math.sin(t*Math.PI),.34*t],
      () => .135,t => Math.floor(t*10)%2 ? iron : ink,.069)
    s.oval([side*1.32,1.42,.34],[.195,.19,.19],jade,.07)
    if (side===-1) {
      s.block([-1.32,1.17,.38],[.53,.39,.45],brass)
      s.block([-1.32,1.16,.62],[.41,.2,.05],ink)
      for (let j=0;j<3;j++) s.block([-1.32,1.14+j*.054,.75+j*.06],[.32,.04,.32],j===1?scarlet:paper)
    }
    s.joint = joint.screen
  }
  s.block([0,1.89,-.58],[1.24,.69,.08],jade)
  for (let i=0;i<6;i++) s.line([-.43,1.68+.086*i,-.65],[.43,1.68+.086*i,-.65],.041,ink,[0,0,-1])
  s.joint = joint.stamp
  s.rod(stampGrip,[1.32,.89,.34],.11,cherry,.056)
  s.block([1.32,.93,.34],[.48,.18,.38],brass)
  s.block([1.32,.81,.34],[.73,.17,.56],scarlet,.065)
  s.block([1.32,.7,.34],[.76,.08,.59],ink,.063)
  return s.finish(6)
}
