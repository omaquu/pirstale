// Render-only settings. Weather alone goes through the local demo transaction.
export const defaults37 = { hour: 15, azimuth: 225, intensity: 1, kelvin: 5500, yaw: .22, pitch: .76 };
const panels = new WeakMap();
const degrees = n => `${Math.round(n * 180 / Math.PI)}°`;
// The panel owns permission, not an option in a save or a query string.
export function lockView(cv) {
  const s = panels.get(cv), o = cv.options;
  if (s?.demo && s.dev && s.map && !s.m && !s.sideOpen && !s.model && !s.g.battle) return;
  o.yaw = defaults37.yaw;
  o.pitch = defaults37.pitch;
}
const sliders = [
  [
    'hour',
    'Kellonaika',
    0,
    24,
    0.25,
    (n) => `${String(Math.floor(n) % 24).padStart(2, '0')}:${String(Math.round((n % 1) * 60)).padStart(2, '0')}`,
  ],
  ['azimuth', 'Auringon suunta', 0, 360, 1, (n) => `${n}°`],
  ['intensity', 'Valoteho', 0, 2, 0.01, (n) => `${Math.round(n * 100)} %`],
  ['kelvin', 'Värilämpötila', 2500, 9500, 50, (n) => `${n} K`],
  ['yaw', 'Kameran suunta', -Math.PI, Math.PI, Math.PI / 180, degrees],
  ['pitch', 'Kameran kallistus', .6, 1.52, .01, degrees],
];
export function devPanel(s, u, width) {
  if (!s.demo || !s.dev) return;
  panels.set(s.cv, s);
  const { H, c, txt, plate, button, hit } = u,
    o = s.cv.options;
  const w = Math.min(316, width - 10),
    h = Math.min(H - 8, 382),
    x = 6,
    y = Math.max(4, Math.min(H - h - 6, H > 500 ? 120 : 6));
  const margin = 12,
    left = x + margin,
    span = w - 2 * margin,
    line = (h - 99) / sliders.length;
  hit(x, y, w, h, '', () => {});
  plate(x, y, w, h, 1);
  txt('DEV   ·   Valo, sää ja kamera', left, y + 21, 16, '#ffe0a2', 'left', w - 98, true);
  button(x + w - 76, y + 6, 38, 30, '↺', () => {
    Object.assign(o, defaults37);
    s.send('weather37', 'auto');
  });
  button(x + w - 36, y + 6, 31, 30, '×', () => (s.dev = false));
  sliders.forEach(([key, label, min, max, step, fmt], i) => {
    const top = y + 41 + line * i,
      cy = top + line * 0.69,
      p = (o[key] - min) / (max - min);
    txt(label, left, top + 9, 13, '#fff2dc', 'left', span - 70);
    txt(fmt(o[key]), left + span, top + 9, 13, '#ffeeae', 'right', 66);
    c.save();
    c.lineWidth = 5;
    c.lineCap = 'round';
    const gradient = c.createLinearGradient(left, 0, left + span, 0);
    gradient.addColorStop(0, key === 'kelvin' ? '#ff963f' : '#754889');
    gradient.addColorStop(1, key === 'kelvin' ? '#aacfff' : '#ffd584');
    c.strokeStyle = gradient;
    c.beginPath();
    c.moveTo(left, cy);
    c.lineTo(left + span, cy);
    c.stroke();
    c.fillStyle = '#ffdc87';
    c.strokeStyle = '#432243';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(left + span * p, cy, 7, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.restore();
    const set = (px) => {
      const v = min + (max - min) * Math.max(0, Math.min(1, (px - left) / span));
      o[key] = Math.round(v / step) * step;
    };
    hit(left - 6, top, span + 12, line, label, (px) =>
      Number.isFinite(px) ? set(px) : (o[key] = defaults37[key]),
    );
    s.areas.at(-1).slider = { set, key, step, min, max };
  });
  const unit = (span + 3) / 4;
  for (const [i, [k, name]] of [
    ['auto', 'Auto'],
    ['clear', 'Pouta'],
    ['rain', 'Sade'],
    ['snow', 'Lumi'],
  ].entries())
    button(
      left + i * unit,
      y + h - 48,
      unit - 3,
      36,
      name,
      () => s.send('weather37', k),
      (s.g.devWeather || 'auto') === k,
      12,
    );
}
