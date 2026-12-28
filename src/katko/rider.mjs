import { adjacent37 } from './nav37.mjs';
import { mountHeight, separateMount } from './perf38-marks.mjs';
import { horse } from './gait37.mjs';
import { mount63 } from './mount63.mjs';
import { dress63 } from './portrait63.mjs';
import { paintMount } from './occlusion59.mjs';
import { art, mapRides, dim } from './relief.mjs';
import { coords, height } from './land.mjs';
const facing = new Map();
function sail(c, s, t, index, dir) {
  c.strokeStyle = '#e2f8fcb0';
  c.lineWidth = 1.5;
  for (let j = 0; j < 3; j++) {
    const v = (t * 0.72 + j / 3) % 1;
    c.globalAlpha = 1 - v;
    c.beginPath();
    c.ellipse(0, -s * 0.05, s * (0.42 + 0.24 * v), s * (0.12 + 0.08 * v), 0, 0, 7);
    c.stroke();
  }
  c.globalAlpha = 1;
  const im = art['boat' + index],
    w = s * 1.04,
    h = (w * im.height) / im.width;
  c.save();
  c.scale(dir >= 3 && dir <= 5 ? -1 : 1, 1);
  c.translate(0, s * Math.sin(t * 2) * 0.018);
  c.rotate(Math.sin(t * 2.7) * 0.036);
  c.imageSmoothingEnabled = true;
  c.drawImage(im, -w * 0.5, -h, w, h);
  c.restore();
}
export function riders(c, g, team, walk, project, zoom, time, wind = 1, hits = [], target = null) {
  const mounted = [];
  for (const h of team) {
    const index = h.index,
      skin = index % 3,
      active = index === g.leader,
      motion = active ? walk : null,
      [a, b] = motion || coords(h.at);
    if (motion) facing.set(index, [motion.dx, motion.dy]);
    const [dx, dy] = facing.get(index) || [1, 1],
      [x, y] = project(a, b),
      [u, v] = project(a + dx, b + dy);
    const same = team.filter((e) => e.at === h.at),
      size = mountHeight(zoom),
      sea = height(a, b, g.seed) < 0;
    const offset =
      (same.indexOf(h) - (same.length - 1) / 2) * size * 0.62 * (motion ? Math.max(0, 1 - motion.phase) : 1);
    // Ease into the same pose on the last paid edge, not a jump when
    // the travel result replaces the interpolated party. No hidden POIs.
    const goal = active && target && g.nav37 && hits.findLast(p => p.id === target &&
      (p.enemy || p.im.gate != null || p.im.fine));
    let approach = null, blend = 1;
    if (goal) {
      let at = h.at;
      if (motion && motion.spent + motion.cost === motion.total) {
        const [i,j] = coords(g.at), tx = i + motion.dx, ty = j + motion.dy;
        at = `${tx},${ty}`;
        const t = dim(1 - Math.hypot(tx-a,ty-b)/.89,0,1);
        blend = t*t*(3-2*t);
      }
      if ((!motion || motion.spent + motion.cost === motion.total) && adjacent37(at,goal.id,goal)) approach = goal;
    }
    const [X,Y] = g.nav37 && !sea ? separateMount(x+offset,y,size,hits,approach,blend) : [x+offset,y];
    const aim = approach && blend > .78;
    const angle = aim ? Math.atan2(approach.y-Y,approach.x+(approach.im.gate??0)*approach.w-X) : Math.atan2(v-y,u-x);
    const dir = (8 + Math.round(angle * 4 / Math.PI)) % 8;
    const step = motion ? (motion.phase * 1.3) % 1 : -1;
    const look=mount63(g,index);
    paintMount(c, hits, X, Y, size, project.sunOffset, time, wind, ctx => {
      if (sea) sail(ctx, size, time, skin, dir);
      else {
        const im=look.id?dress63(mapRides[`ride0_${dir}`],dir,look):mapRides[`ride${skin}_${dir}`];
        horse(ctx, im, size, time, motion, wind, dir,
          project.sunOffset, 'player', g.people, g.strategy46?.flag51, project.hour63, look.dragon);
      }
    });
    mounted.push({ index, dir, sea, dragon: !sea && look.dragon, step, x: X, y: Y, size });
  }
  return mounted;
}