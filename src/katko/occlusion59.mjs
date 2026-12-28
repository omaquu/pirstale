// Keep the visible, already clipped paintings with this frame's hit list,
// never *in* the list: the map cursor must still pick only sites and units.
const scenery = new WeakMap();
export function registerScenery(hits, items) {
  scenery.set(hits, items);
}

let layer;
// Cut only the rider layer. Repainting land sprites on the main canvas would
// lose their WebGL lighting, wetness and snow, and double-blend soft edges.
export function paintMount(c, hits, x, y, size, sun, time, wind, draw) {
  const items = scenery.get(hits);
  const dx = sun?.x ?? .27, dy = sun?.y ?? -.13;
  // Enclose the 384px pose, banner and projected shadow from horse51.
  const reach = size * Math.min(2.85, 1.05 / Math.max(.01, Math.hypot(dx, dy)));
  const left = x - .8 * size + Math.min(0, 1.14 * dx * reach);
  const right = x + .8 * size + Math.max(0, 1.14 * dx * reach);
  const top = y - 1.21 * size, bottom = y + Math.max(.22 * size, 1.14 * dy * reach);
  let overlap;
  for (let i = (items?.length ?? 0) - 1; i >= 0; i--) {
    const q = items[i];
    // Same root depth as the painter's sort, including altitude, camera
    // rotation and the actual interpolated/adjusted hoof position.
    if (q.tree == null) continue;
    if (q.y <= y) break;
    if (q.y - q.h >= bottom) continue;
    // wet37-props shears the crown about its planted root, not its centre.
    const shear = q.tree ? wind * .014 * Math.sin(time * 1.8 + q.phase) : 0;
    if (q.x + q.w / 2 - Math.min(0, shear * q.h) <= left ||
        q.x - q.w / 2 - Math.max(0, shear * q.h) >= right) continue;
    (overlap ??= []).push({q, shear});
  }
  if (!overlap) {
    c.save(); c.translate(x, y); draw(c); c.restore();
    return;
  }

  // Crop at integer backing pixels, not CSS pixels. Reuse the scratch layer
  // across riders, avoiding canvas resizes during a ride or fractional pan.
  const {a, d, e, f} = c.getTransform();
  const l = Math.max(0, Math.floor(a * left + e)), r = Math.min(c.canvas.width, Math.ceil(a * right + e));
  const u = Math.max(0, Math.floor(d * top + f)), b = Math.min(c.canvas.height, Math.ceil(d * bottom + f));
  const w = r - l, h = b - u;
  if (w <= 0 || h <= 0) return;
  layer ??= document.createElement('canvas').getContext('2d');
  const cv = layer.canvas;
  if (cv.width < w) cv.width = Math.ceil(w / 64) * 64;
  if (cv.height < h) cv.height = Math.ceil(h / 64) * 64;
  layer.clearRect(0, 0, w, h);
  layer.save();
  layer.setTransform(a, 0, 0, d, e - l, f - u);
  layer.save(); layer.translate(x, y); draw(layer); layer.restore();
  layer.globalCompositeOperation = 'destination-out';
  layer.imageSmoothingQuality = 'high';
  for (const {q, shear} of overlap) {
    layer.save();
    layer.transform(1, 0, shear, 1, q.x, q.y);
    layer.drawImage(q.im, -q.w / 2, -q.h, q.w, q.h);
    layer.restore();
  }
  layer.restore();
  c.save(); c.resetTransform(); c.drawImage(cv, 0, 0, w, h, l, u, w, h); c.restore();
}
