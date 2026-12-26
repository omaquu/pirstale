// A visual day, not the command that completes a campaign turn. Time is
// deliberately never derived from (or forwarded to) a reward transaction.
export const period41 = 12 * 60 * 1000;
const wrap = hour => ((hour % 24) + 24) % 24;
const smooth = x => (x = Math.max(0, Math.min(1, x)), x*x*(3-2*x));
export function localHour41(clock, now) {
  clock.origin ??= now;
  return clock.at ?? wrap((clock.base ?? 12) + (now-clock.origin)*24/period41);
}
export function changeClock41(clock, value, now) {
  clock.base = localHour41(clock, now);
  clock.origin = now;
  clock.at = value === 'auto' ? null : wrap(Number(value));
}
export function sky41(hour) {
  const h = wrap(hour), sun = Math.cos((h-12)*Math.PI/12);
  const dawn = smooth(1-Math.abs(h-6)/2.75), dusk = smooth(1-Math.abs(h-18)/2.75);
  const night = 1-smooth((sun+.42)/.88);
  const name = h<4.5||h>=20.5?'Yö':h<8?'Aamu':h<16?'Päivä':'Ilta';
  const time = [Math.floor(h),Math.floor(h*60)%60].map(n=>String(n).padStart(2,'0')).join(':');
  return {h,sun,night,dawn,dusk,name,time,azimuth:(h*15+360)%360};
}
export function timeFrame41(s, now) {
  const o = s.cv.options;
  const hour = localHour41(s.clock41??={},now);
  if (s.demo && s.dev && s.map) {
    if (!s.inspectTime41) o.hour = hour;
    s.inspectTime41 = true;
  } else {
    s.inspectTime41 = false;
    o.hour = hour;
    o.azimuth = sky41(hour).azimuth;
  }
  s.sun41 = sky41(o.hour);
}