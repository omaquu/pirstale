// A visual day, not the command that completes a campaign turn. Time is
// deliberately never derived from (or forwarded to) a reward transaction.
export const period41 = 12 * 60 * 1000;
const wrap = hour => ((hour % 24) + 24) % 24;
const smooth = x => (x = Math.max(0, Math.min(1, x)), x*x*(3-2*x));
export function localHour41(clock, now) {
  if (clock.at != null) return clock.at;
  if (clock.mode === 'real') {
    // rAF 'now' is monotonic, not an epoch. Resample after sleep, DST or a zone change.
    const d = new Date();
    return d.getHours() + d.getMinutes()/60 + d.getSeconds()/3600 + d.getMilliseconds()/3600000;
  }
  clock.origin ??= now;
  return wrap((clock.base ?? 12) + (now-clock.origin)*24/period41);
}
export function changeClock41(clock, value, now) {
  clock.base = localHour41(clock, now);
  clock.origin = now;
  clock.mode = value === 'real' || value === 'auto' ? value : 'manual';
  clock.at = clock.mode === 'manual' ? wrap(Number(value)) : null;
}
const presets41 = [['Aamu','06:00',6],['Päivä','12:00',12],['Ilta','18:00',18],['Yö','00:00',0]];
export function clockRows41(s, row) {
  const strategy = !!s.g.strategy46;
  const clock = s.clock41 ??= {};
  const selected = clock.at ?? clock.mode ?? (strategy ? 'real' : 'auto');
  function option(name, desc, value) {
    row(name, desc, () => {
      changeClock41(clock, value, performance.now());
      s.close();
    }, selected === value);
  }
  if (strategy) option('Paikallisaika','Valaistus seuraa laitteesi kelloa.','real');
  option(strategy ? 'Nopea kierto' : 'Automaattinen','Täysi kierros 12 minuutissa','auto');
  for (const preset of presets41) option(...preset);
}
export function solar41(hour) {
  const h = wrap(hour), sun = Math.cos((h-12)*Math.PI/12);
  const dawn = smooth(1-Math.abs(h-6)/2.75), dusk = smooth(1-Math.abs(h-18)/2.75);
  const night = 1-smooth((sun+.42)/.88);
  return {h,sun,night,dawn,dusk,azimuth:(h*15+360)%360};
}
export function sky41(hour) {
  const sky = solar41(hour), h = sky.h;
  const name = h<4.5||h>=20.5?'Yö':h<8?'Aamu':h<16?'Päivä':'Ilta';
  // Avoid dropping a minute at e.g. 12:01:00.000 after fractional-hour wrapping.
  const minute = Math.floor(h*60 + 1e-9) % 1440;
  const time = [Math.floor(minute/60),minute%60].map(n=>String(n).padStart(2,'0')).join(':');
  return {...sky,name,time};
}
export function timeFrame41(s, now) {
  const o = s.cv.options;
  const clock = s.clock41 ??= {};
  // The frame loop can start before the campaign snapshot arrives.
  if (s.g?.strategy46) clock.mode ??= 'real';
  const hour = localHour41(clock,now);
  if (s.demo && s.dev && s.map) {
    if (!s.inspectTime41) o.hour = hour;
    s.inspectTime41 = true;
  } else {
    s.inspectTime41 = false;
    o.hour = hour;
  }
  s.sun41 = sky41(o.hour);
  if (!s.inspectTime41) o.azimuth = s.sun41.azimuth;
}