// The invented diary of Alex, the person of the demo data of OrgMe. Meals with
// onion bring bowel symptoms, and coffee in a hurry brings heartburn, so the
// analysis has two patterns to find. Nothing here is a record of a real person.

export const DIARY_DAYS = 42

const DAY_MS = 86_400_000

/** One meal. Without `symptoms` it is not rated yet. */
const BREAKFASTS = [
  { essen: 'Haferflocken mit Banane', marker: ['hafer', 'milch', 'banane'], getraenke: 'Tee' },
  {
    essen: 'Zwei Brötchen mit Käse',
    marker: ['broetchen', 'kaese', 'kaffee'],
    getraenke: 'Kaffee',
    tempo: 'hastig',
    ort: 'unterwegs',
    backHerkunft: 'Bäcker',
    backTeig: 'normal, schnell',
    symptoms: 'heartburn',
  },
  {
    essen: 'Roggenbrot mit Ei',
    marker: ['mischbrot', 'eier'],
    getraenke: 'Wasser',
    backHerkunft: 'Bäcker',
    backTeig: 'Sauerteig, lange Führung',
  },
]

const LUNCHES = [
  {
    essen: 'Linseneintopf mit Zwiebeln',
    marker: ['huelsen', 'zwiebel', 'karotte'],
    zubereitung: ['gekocht, gegart'],
    symptoms: 'bloating',
  },
  { essen: 'Reis mit Hähnchen und Karotten', marker: ['reis', 'fleisch', 'karotte'], zubereitung: ['gebraten'] },
  {
    essen: 'Pommes mit Ketchup',
    marker: ['kartoffel', 'ketchup', 'fettreich'],
    zubereitung: ['frittiert'],
    ort: 'Restaurant',
    portion: 'groß',
  },
  { essen: 'Salat mit Paprika', marker: ['rohkost', 'paprika'], zubereitung: ['roh'], ort: 'Arbeit' },
]

const DINNERS = [
  { essen: 'Kartoffelsuppe von Mia', marker: ['kartoffel', 'karotte'], zubereitung: ['gekocht, gegart'] },
  {
    essen: 'Nudeln mit Zwiebeln und Knoblauch',
    marker: ['nudeln', 'zwiebel', 'knoblauch'],
    zubereitung: ['gebraten'],
    portion: 'groß',
    symptoms: 'bloating',
  },
  { essen: 'Brot mit Käse, dazu ein Bier', marker: ['mischbrot', 'kaese', 'alkohol'], getraenke: 'Bier' },
  { essen: 'Linsensalat', marker: ['huelsen', 'paprika'], zubereitung: ['roh'] },
  { essen: 'Ofengemüse mit Reis', marker: ['reis', 'karotte', 'pilze'], zubereitung: ['aufgewärmt'] },
]

const NO_SYMPTOM = { voelle: 0, sodbrennen: 0, blaehbauch: 0, winde: 0, schmerz: 0 }

/** The ratings of a symptom, with its onset and its duration. `strength` is 2 or 3. */
const SYMPTOMS = {
  heartburn: (strength) => ({
    sym: { ...NO_SYMPTOM, sodbrennen: strength, voelle: 1 },
    beginn: 'unter 30 min',
    dauer: '1 h',
  }),
  bloating: (strength) => ({
    sym: { ...NO_SYMPTOM, blaehbauch: strength, winde: 2, schmerz: strength - 2 },
    beginn: '2 – 6 h',
    dauer: '3 h',
  }),
}

const ratings = (symptoms, day) =>
  symptoms ? SYMPTOMS[symptoms](2 + (day % 2)) : { sym: NO_SYMPTOM, beginn: '', dauer: '' }

const NOT_RATED = {
  sym: { voelle: null, sodbrennen: null, blaehbauch: null, winde: null, schmerz: null },
  beginn: '',
  dauer: '',
}

const MEALS = [
  { mahlzeit: 'Frühstück', zeit: '07:10', dishes: BREAKFASTS },
  { mahlzeit: 'Mittag', zeit: '12:30', dishes: LUNCHES },
  { mahlzeit: 'Abend', zeit: '19:00', dishes: DINNERS },
]

/** The day `offset` days after `today`, as `YYYY-MM-DD`. */
export function dayKey(today, offset) {
  return new Date(Date.parse(`${today}T00:00:00Z`) + offset * DAY_MS).toISOString().slice(0, 10)
}

function mealEntry(today, daysAgo, { mahlzeit, zeit, dishes }) {
  const datum = dayKey(today, -daysAgo)
  const { symptoms, ...dish } = dishes[daysAgo % dishes.length]
  const written = `${datum}T${zeit}:00.000Z`
  return {
    id: `demo-${datum}-${zeit.slice(0, 2)}`,
    datum,
    zeit,
    mahlzeit,
    ort: 'Zuhause',
    getraenke: 'Wasser',
    portion: 'normal',
    tempo: 'normal',
    zubereitung: [],
    backHerkunft: '',
    backTeig: '',
    notiz: '',
    ...dish,
    ...(daysAgo === 0 ? NOT_RATED : ratings(symptoms, daysAgo)),
    erstellt: written,
    geaendert: written,
  }
}

function dayRecord(today, daysAgo) {
  const datum = dayKey(today, -daysAgo)
  return {
    datum,
    stuhl: ['4', '3', '4', '5'][daysAgo % 4],
    anzahl: 1 + (daysAgo % 2),
    schlaf: ['gut', 'mittel', 'gut', 'schlecht'][daysAgo % 4],
    stress: String(daysAgo % 3),
    bewegung: daysAgo % 3 === 0 ? 'Spaziergang mit Mia' : '',
    medikamente: '',
    notiz: daysAgo === 20 ? 'Viel los wegen der neuen Küche' : '',
    geaendert: `${datum}T21:00:00.000Z`,
  }
}

/** Six weeks up to `today`. Today has a breakfast that is not rated, and no record of the day. */
export function demoDiary(today) {
  const daysBefore = Array.from({ length: DIARY_DAYS - 1 }, (_, n) => n + 1)
  return {
    eintraege: [
      ...daysBefore.flatMap((daysAgo) => MEALS.map((meal) => mealEntry(today, daysAgo, meal))),
      mealEntry(today, 0, MEALS[0]),
    ],
    tage: Object.fromEntries(daysBefore.map((daysAgo) => [dayKey(today, -daysAgo), dayRecord(today, daysAgo)])),
  }
}

/** Older meals as CSV. One row has no valid date, and one marker is not known. */
export function olderMealsCsv(today) {
  const rows = [
    ['Datum', 'Uhrzeit', 'Mahlzeit', 'Essen', 'Zutaten-Marker', 'Blähbauch', 'Winde', 'Notiz'],
    [dayKey(today, -60), '19:00', 'Abend', 'Zwiebelkuchen', 'Zwiebel, Croissant, Kuchen', '3', '2', 'beim Nachbarn'],
    [dayKey(today, -59), '12:30', 'Mittag', 'Reis mit Gemüse', 'Reis, Karotten', '0', '0', ''],
    [dayKey(today, -58), '19:00', 'Abend', 'Maniok mit Bohnen', 'Hülsenfrüchte, Maniok', '1', '2', ''],
    ['gestern', '12:30', 'Mittag', 'Zeile ohne gültiges Datum', '', '', '', ''],
  ]
  return `\uFEFF${rows.map((row) => row.join(';')).join('\r\n')}\r\n`
}
