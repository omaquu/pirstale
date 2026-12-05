export const rouletteChipCents = 100
export const rouletteWheelOrder = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26]
const reds = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36])
export const rouletteColor = (/** @type {number} */ pocket) => pocket === 0 ? 'green' : reds.has(pocket) ? 'red' : 'black'

/** @typedef {{id: string, units: number}} RouletteWager */
/** @typedef {{id: string, label: string, short: string, pockets: number[], payout: number, x: number, y: number, width: number, height: number, color: string}} RouletteSpot */

export const rouletteFeltSize = { width: 768, height: 432 }
const grid = { x: 77, y: 48, width: 49, height: 65, columns: 12, rows: 3 }
const right = grid.x + grid.columns * grid.width
const front = grid.y + grid.rows * grid.height
const series = (/** @type {number} */ length, /** @type {number} */ start = 1) => Array.from({ length }, (_, index) => start + index)
const numbers = series(36)
const numberAt = (/** @type {number} */ column, /** @type {number} */ row) => column * 3 + 3 - row
const insideLabels = {
  straight: 'Numero', split: 'Jaettu panos', street: 'Kolmikko',
  corner: 'Nelikko', line: 'Kuusikko',
}

/** @type {RouletteSpot[]} */
const straight = []
/** @type {RouletteSpot[]} */
const outside = []
/** @type {RouletteSpot[]} */
const seams = []

/** @param {string} id @param {string} label @param {string} short @param {number[]} pockets
 * @param {number} x @param {number} y @param {number} width @param {number} height @param {string} [color] */
function spot(id, label, short, pockets, x, y, width, height, color = 'green') {
  return { id, label, short, pockets, payout: 36 / pockets.length - 1, x, y, width, height, color }
}

/** @param {keyof typeof insideLabels} kind @param {number[]} pockets @param {number} x @param {number} y
 * @param {number} width @param {number} height */
function seam(kind, pockets, x, y, width, height) {
  const sorted = [...pockets].sort((a, b) => a - b)
  const list = sorted.join(', ')
  seams.push(spot(kind + ':' + sorted.join(','), insideLabels[kind] + ' ' + list, list, sorted, x - width / 2, y - height / 2, width, height))
}

straight.push(spot('straight:0', 'Numero 0', '0', [0], 24, grid.y, grid.x - 24, front - grid.y))
for (let column = 0; column < grid.columns; column++) {
  const x = grid.x + column * grid.width
  for (let row = 0; row < grid.rows; row++) {
    const y = grid.y + row * grid.height
    const pocket = numberAt(column, row)
    straight.push(spot('straight:' + pocket, 'Numero ' + pocket, String(pocket), [pocket], x, y, grid.width, grid.height, rouletteColor(pocket)))
    if (column < grid.columns - 1) seam('split', [pocket, numberAt(column + 1, row)], x + grid.width, y + grid.height / 2, 12, grid.height)
    if (row < grid.rows - 1) seam('split', [pocket, numberAt(column, row + 1)], x + grid.width / 2, y + grid.height, grid.width, 12)
    if (column === 0) seam('split', [0, pocket], x, y + grid.height / 2, 12, grid.height)
    if (column < grid.columns - 1 && row < grid.rows - 1) {
      seam('corner', [pocket, pocket - 1, pocket + 3, pocket + 2], x + grid.width, y + grid.height, 15, 15)
    }
    if (column === 0 && row < grid.rows - 1) {
      seam('street', [0, pocket, pocket - 1], x, y + grid.height, 15, 15)
    }
  }
  seam('street', series(3, column * 3 + 1), x + grid.width / 2, front, grid.width, 19)
  if (column < grid.columns - 1) seam('line', series(6, column * 3 + 1), x + grid.width, front, 15, 19)
}
seam('corner', [0, 1, 2, 3], grid.x, front, 15, 19)

for (let group = 0; group < 3; group++) {
  const first = group * 12 + 1
  const column = group + 1
  outside.push(spot('dozen:' + column, 'Tusina ' + first + '–' + (first + 11), first + '–' + (first + 11), series(12, first), grid.x + group * grid.width * 4, 265, grid.width * 4, 47))
  outside.push(spot('column:' + column, 'Sarake ' + column + ' · 2:1', '2:1', numbers.filter(number => (number - column) % 3 === 0), right, grid.y + (2 - group) * grid.height, 66, grid.height))
}

/** @type {{id:string, label:string, short:string, pockets:number[], color?:string}[]} */
const outsideOptions = [
  { id: 'low', label: 'Pienet 1–18', short: '1–18', pockets: numbers.slice(0, 18) },
  { id: 'even', label: 'Parillinen', short: 'PARILLINEN', pockets: numbers.filter(n => n % 2 === 0) },
  { id: 'red', label: 'Punainen', short: 'PUNAINEN', pockets: numbers.filter(n => reds.has(n)), color: 'red' },
  { id: 'black', label: 'Musta', short: 'MUSTA', pockets: numbers.filter(n => !reds.has(n)), color: 'black' },
  { id: 'odd', label: 'Pariton', short: 'PARITON', pockets: numbers.filter(n => n % 2 !== 0) },
  { id: 'high', label: 'Isot 19–36', short: '19–36', pockets: numbers.slice(18) },
]
for (const [index, bet] of outsideOptions.entries()) {
  outside.push(spot(bet.id, bet.label, bet.short, bet.pockets, grid.x + index * grid.width * 2, 312, grid.width * 2, 55, bet.color))
}

export const rouletteFeltCells = [...straight, ...outside]
export const rouletteGroups = [
  { name: 'Numerot', spots: [...straight].sort((a, b) => a.pockets[0] - b.pockets[0]) },
  { name: 'Ulkopanokset', spots: outside },
  { name: 'Viivan ja kulman yhdistelmät', spots: seams },
]
const byId = new Map(rouletteGroups.flatMap(({ spots }) => spots.map(area => [area.id, area])))
const hitOrder = [...seams].sort((a, b) => a.width * a.height - b.width * b.height).concat(rouletteFeltCells)

export const rouletteSpot = (/** @type {string} */ id) => byId.get(id)

/** @param {number} x @param {number} y */
export function rouletteSpotAt(x, y) {
  return hitOrder.find(area => x >= area.x && x < area.x + area.width && y >= area.y && y < area.y + area.height)
}

/** @param {unknown} input */
export function parseRouletteWagers(input) {
  if (!Array.isArray(input) || input.length === 0 || input.length > byId.size) return null
  const ids = new Set()
  /** @type {{area: RouletteSpot, units: number}[]} */
  const wagers = []
  let chips = 0
  for (const wager of input) {
    const area = typeof wager?.id === 'string' ? byId.get(wager.id) : undefined
    if (!area || ids.has(area.id) || !Number.isSafeInteger(wager.units) || wager.units < 1) return null
    ids.add(area.id)
    chips += wager.units
    wagers.push({ area, units: wager.units })
  }
  const wagerCents = chips * rouletteChipCents
  if (!Number.isSafeInteger(wagerCents * 36)) return null
  return { wagers, wagerCents }
}

/** @param {NonNullable<ReturnType<typeof parseRouletteWagers>>} round @param {number} pocket */
export function rouletteReturn(round, pocket) {
  return round.wagers.reduce((cents, { area, units }) =>
    cents + (area.pockets.includes(pocket) ? units * rouletteChipCents * (area.payout + 1) : 0), 0)
}

export function drawRoulettePocket() {
  const value = new Uint32Array(1)
  const range = 2 ** 32
  const cleanRange = range - range % 37
  do crypto.getRandomValues(value)
  while (value[0] >= cleanRange)
  return value[0] % 37
}
