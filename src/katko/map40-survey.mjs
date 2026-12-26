// Read the chart in its native 16-bit rows. A reveal mutates existing chunks
// in place; comparing object identities would miss the next paid step.
export function surveyWindow(data) {
  let x, y;
  const chunks = [];
  return (g, ox, oy) => {
    if (x !== ox || y !== oy) {
      x = ox; y = oy;
      chunks.length = 0;
      for (let j = (y-32)>>4; j <= (y+31)>>4; j++) {
        for (let i = (x-32)>>4; i <= (x+31)>>4; i++) {
          chunks.push({key: `${i},${j}`, left: 32+i*16-x, top: 32+j*16-y,
            rows: new Int32Array(16).fill(-1)});
        }
      }
    }
    let changed = false;
    for (const {key, left, top, rows} of chunks) {
      const source = g.chart?.[key];
      for (let j = Math.max(0,-top); j < Math.min(16,64-top); j++) {
        const bits = source?.[j] ?? 0;
        if (bits === rows[j]) continue;
        changed = true;
        rows[j] = bits;
        const offset = (j+top)*64+left;
        for (let i = Math.max(0,-left); i < Math.min(16,64-left); i++)
          data[offset+i] = bits & (1<<i) ? 255 : 0;
      }
    }
    return changed;
  };
}

// Keep the full vertex grid, normals and every triangle at the feathered
// boundary. A unit square with four unknown corners has no visible surface
// in the bilinear discovery texture. Skip it *before* fragment shading.
const grids = new Map();
export function clipSurvey(tile, data, x, y, span) {
  const {geometry} = tile;
  const rows = tile.rows ??= new Int32Array(span+1).fill(-1);
  let dirty = false;
  for (let j = 0; j <= span; j++) {
    const offset = (32+y+j)*64+32+x;
    let row = 0;
    for (let i = 0; i <= span; i++) if (data[offset+i]) row |= 1<<i;
    if (rows[j] !== row) { dirty = true; rows[j] = row; }
  }
  if (!dirty) return;
  const index = geometry.index, cells = geometry.parameters.widthSegments;
  const res = cells/span;
  if (!grids.has(cells)) grids.set(cells,index.array.slice());
  const grid = grids.get(cells);
  let count = 0;
  for (let j = 0; j < span; j++) {
    const visible = rows[j] | rows[j+1];
    for (let v = 0; v < res; v++) {
      for (let i = 0; i < span; i++) if (visible & (3<<i)) {
        const start = ((j*res+v)*cells+i*res)*6;
        for (let k = start; k < start+res*6; k++) index.array[count++] = grid[k];
      }
    }
  }
  geometry.setDrawRange(0,count);
  index.needsUpdate = true;
}
