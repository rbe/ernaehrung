// Reads an amount as people type it: `6`, `1,5`, `1/2`, `1 ½`, `2-3`, `ca. 200 g`.

const spellings = (kind, factor, ...names) => names.map((name) => [name, { kind, factor }])

// Two amounts of the same kind can be subtracted. `factor` converts to the base unit of the kind.
const UNITS = new Map([
  ...spellings('piece', 1, '', 'stück', 'stücke', 'stueck', 'stk', 'st', 'x', 'piece', 'pieces', 'pc', 'pcs'),
  ...spellings('mass', 0.001, 'mg', 'milligramm'),
  ...spellings('mass', 1, 'g', 'gr', 'gramm', 'gram', 'grams'),
  ...spellings('mass', 500, 'pfund', 'pound', 'pounds'),
  ...spellings('mass', 1000, 'kg', 'kilo', 'kilogramm', 'kilogram', 'kilograms'),
  ...spellings('volume', 1, 'ml', 'milliliter', 'millilitre', 'millilitres'),
  ...spellings('volume', 5, 'tl', 'teelöffel', 'tsp', 'teaspoon', 'teaspoons'),
  ...spellings('volume', 10, 'cl', 'zentiliter'),
  ...spellings('volume', 15, 'el', 'esslöffel', 'tbsp', 'tablespoon', 'tablespoons'),
  ...spellings('volume', 100, 'dl', 'deziliter'),
  ...spellings('volume', 1000, 'l', 'liter', 'litre', 'litres', 'liters'),
  ...spellings('bunch', 1, 'bund', 'bünde', 'bunch', 'bunches'),
  ...spellings('can', 1, 'dose', 'dosen', 'can', 'cans'),
  ...spellings('bottle', 1, 'flasche', 'flaschen', 'bottle', 'bottles'),
  ...spellings('jar', 1, 'glas', 'gläser', 'jar', 'jars'),
  ...spellings('pack', 1, 'packung', 'packungen', 'pck', 'pkg', 'pack', 'packs'),
  ...spellings('slice', 1, 'scheibe', 'scheiben', 'slice', 'slices'),
  ...spellings('clove', 1, 'zehe', 'zehen', 'clove', 'cloves'),
  ...spellings('cup', 1, 'tasse', 'tassen', 'cup', 'cups'),
  ...spellings('head', 1, 'kopf', 'köpfe', 'head', 'heads'),
  ...spellings('bulb', 1, 'knolle', 'knollen', 'bulb', 'bulbs'),
  ...spellings('bag', 1, 'tüte', 'tüten', 'beutel', 'bag', 'bags'),
  ...spellings('cube', 1, 'würfel', 'cube', 'cubes'),
  ...spellings('bar', 1, 'tafel', 'tafeln', 'bar', 'bars'),
  ...spellings('stalk', 1, 'stange', 'stangen', 'stalk', 'stalks'),
  ...spellings('sprig', 1, 'zweig', 'zweige', 'sprig', 'sprigs'),
  ...spellings('leaf', 1, 'blatt', 'blätter', 'leaf', 'leaves'),
  ...spellings('pinch', 1, 'prise', 'prisen', 'pinch', 'pinches'),
  ...spellings('net', 1, 'netz', 'netze', 'net', 'nets'),
  ...spellings('sachet', 1, 'päckchen', 'sachet', 'sachets'),
])

const FRACTIONS = { '¼': '1/4', '½': '1/2', '¾': '3/4', '⅓': '1/3', '⅔': '2/3', '⅛': '1/8' }
const NUMBER = String.raw`(?:\d+ )?\d+\/\d+|\d+(?:[.,]\d+)*`
const AMOUNT = new RegExp(
  String.raw`^(?:(?:ca|circa|etwa|about)\.? ?)?(${NUMBER})(?: ?(?:-|–|bis|to) ?(${NUMBER}))? ?(\D*)$`,
  'i',
)
const GERMAN_THOUSANDS = /^[1-9]\d{0,2}(?:\.\d{3})+(?:,\d+)?$/

const tidy = (text) =>
  text
    .replace(/[¼½¾⅓⅔⅛]/g, (sign) => ` ${FRACTIONS[sign]}`)
    .replace(/\s+/g, ' ')
    .trim()

// Nobody plans 1500 kg: with a large unit, `1.500` is one and a half.
const LARGE_UNIT = 1000

function isThousands(text, factor) {
  return GERMAN_THOUSANDS.test(text) && (factor < LARGE_UNIT || text.includes(','))
}

function decimalOf(text, factor) {
  return Number((isThousands(text, factor) ? text.replaceAll('.', '') : text).replace(',', '.'))
}

function numberOf(text, factor) {
  if (!text.includes('/')) return decimalOf(text, factor)
  const [fraction, whole = '0'] = text.split(' ').reverse()
  const [above, below] = fraction.split('/')
  return Number(whole) + Number(above) / Number(below)
}

function unitOf(text) {
  const name = text.toLowerCase().replace(/\.$/, '').trim()
  return UNITS.get(name) ?? { kind: `unit ${name}`, factor: 1 }
}

// The unit can stand in the field of the amount, as `200 g`. Two different units are no amount.
function unitText(inQuantity, unit) {
  const [typed, field] = [inQuantity.trim(), unit.trim()]
  if (!typed || !field) return typed || field
  return typed.toLowerCase() === field.toLowerCase() ? field : null
}

/**
 * Returns the amount in the base unit of its kind, or null when the text is no number.
 * A range as `2-3` has a different `least` and `most`.
 */
export function amountOf({ quantity = '', unit = '' }) {
  const match = AMOUNT.exec(tidy(quantity))
  const unitName = match && unitText(match[3], unit)
  if (!match || unitName === null) return null
  const { kind, factor } = unitOf(unitName)
  const numbers = [match[1], match[2] ?? match[1]].map((text) => numberOf(text, factor))
  if (!numbers.every(Number.isFinite)) return null
  return {
    kind,
    factor,
    unit: unitName,
    least: Math.min(...numbers) * factor,
    most: Math.max(...numbers) * factor,
    decimalPoint: /\d\.\d{1,2}(?!\d)/.test(quantity),
  }
}

/** Writes `size` of the base unit in the unit of `amount`. It rounds up, so that the list never names too little. */
export function writeAmount(size, { factor, unit, decimalPoint }) {
  const rounded = String(Math.ceil((size / factor) * 100 - 1e-6) / 100)
  return { quantity: decimalPoint ? rounded : rounded.replace('.', ','), unit }
}
