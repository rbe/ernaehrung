export type SymKey = 'voelle' | 'sodbrennen' | 'blaehbauch' | 'winde' | 'schmerz'
export type SymValues = Record<SymKey, number | null>

export type Eintrag = {
  id: string
  datum: string
  zeit: string
  mahlzeit: string
  ort: string
  essen: string
  getraenke: string
  portion: string
  tempo: string
  zubereitung: string[]
  marker: string[]
  backHerkunft: string
  backTeig: string
  sym: SymValues
  beginn: string
  dauer: string
  notiz: string
  erstellt: string
  geaendert: string
}

export type Tag = {
  datum: string
  stuhl: string
  anzahl: number | null
  schlaf: string
  stress: string
  bewegung: string
  medikamente: string
  notiz: string
  geaendert: string
}

export type Tagebuch = {
  eintraege: Eintrag[]
  tage: Record<string, Tag>
}

export const MARKER_GROUPS: { name: string; items: [string, string][] }[] = [
  {
    name: 'Zwiebelgewächse',
    items: [
      ['zwiebel', 'Zwiebel'],
      ['lauch', 'Lauch'],
      ['knoblauch', 'Knoblauch'],
    ],
  },
  {
    name: 'Brot und Backwaren',
    items: [
      ['broetchen', 'Weizenbrötchen'],
      ['weissbrot', 'Toast, Weißbrot'],
      ['mischbrot', 'Misch-, Roggenbrot'],
      ['vollkorn', 'Vollkornbrot'],
      ['dinkel', 'Dinkel'],
      ['suessgebaeck', 'Croissant, Kuchen'],
    ],
  },
  {
    name: 'Getreide und Beilagen',
    items: [
      ['hafer', 'Haferflocken'],
      ['muesli', 'Müsli, Trockenobst'],
      ['nudeln', 'Nudeln (Weizen)'],
      ['reis', 'Reis'],
      ['kartoffel', 'Kartoffeln'],
    ],
  },
  {
    name: 'Milchprodukte',
    items: [
      ['milch', 'Milch'],
      ['joghurt', 'Joghurt, Quark'],
      ['kaese', 'Käse'],
    ],
  },
  {
    name: 'Gemüse und Obst',
    items: [
      ['paprika', 'Paprika'],
      ['karotte', 'Karotten'],
      ['kohl', 'Kohl'],
      ['huelsen', 'Hülsenfrüchte'],
      ['rohkost', 'Rohkost, Salat'],
      ['pilze', 'Pilze'],
      ['apfelbirne', 'Apfel, Birne'],
      ['steinobst', 'Steinobst'],
      ['banane', 'Banane'],
      ['beeren', 'Beeren'],
    ],
  },
  {
    name: 'Eiweiß und Fett',
    items: [
      ['eier', 'Eier'],
      ['wurst', 'Wurst, Speck'],
      ['fleisch', 'Fleisch, Fisch'],
      ['fettreich', 'fettreich, frittiert'],
    ],
  },
  {
    name: 'Würze und Getränke',
    items: [
      ['ketchup', 'Ketchup, Fertigsoße'],
      ['scharf', 'scharf'],
      ['suessstoff', 'Zuckerersatz, Light'],
      ['kaffee', 'Kaffee'],
      ['alkohol', 'Alkohol'],
      ['kohlensaeure', 'Kohlensäure'],
    ],
  },
]

export const LABEL: Record<string, string> = Object.fromEntries(MARKER_GROUPS.flatMap((g) => g.items))
export const BACK = new Set(['broetchen', 'weissbrot', 'mischbrot', 'vollkorn', 'dinkel', 'suessgebaeck'])
export const FRUCTAN = [
  'zwiebel',
  'lauch',
  'knoblauch',
  'broetchen',
  'weissbrot',
  'mischbrot',
  'vollkorn',
  'dinkel',
  'suessgebaeck',
  'nudeln',
  'muesli',
]

export const SYM: [SymKey, string][] = [
  ['voelle', 'Völlegefühl, Druck im Oberbauch'],
  ['sodbrennen', 'Sodbrennen, Aufstoßen'],
  ['blaehbauch', 'Blähbauch'],
  ['winde', 'Winde'],
  ['schmerz', 'Bauchschmerz, Krämpfe'],
]

export const OPTS = {
  mahlzeit: ['Frühstück', 'Mittag', 'Abend', 'Snack'],
  ort: ['Zuhause', 'Hotel', 'Arbeit', 'Restaurant', 'unterwegs'],
  portion: ['klein', 'normal', 'groß', 'sehr groß'],
  tempo: ['in Ruhe', 'normal', 'hastig'],
  zubereitung: ['roh', 'gekocht, gegart', 'gebraten', 'frittiert', 'aufgewärmt'],
  backHerkunft: ['Bäcker', 'Supermarkt, Aufback', 'Hotel', 'verpackt', 'selbst gebacken'],
  backTeig: ['Sauerteig, lange Führung', 'normal, schnell', 'weiß nicht'],
  beginn: ['unter 30 min', '30 min – 2 h', '2 – 6 h', 'später'],
  schlaf: ['gut', 'mittel', 'schlecht'],
  stress: ['0', '1', '2', '3'],
  stuhl: ['keiner', '1', '2', '3', '4', '5', '6', '7'],
}

const MEAL_ORDER: Record<string, number> = { Frühstück: 0, Mittag: 1, Snack: 2, Abend: 3 }
export const DATE = /^\d{4}-\d{2}-\d{2}$/

const pad = (n: number) => String(n).padStart(2, '0')
export function today(now = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}
export function nowTime(now = new Date()): string {
  return `${pad(now.getHours())}:${pad(now.getMinutes())}`
}
export function guessMeal(now = new Date()): string {
  const h = now.getHours()
  return h < 11 ? 'Frühstück' : h < 15 ? 'Mittag' : h < 18 ? 'Snack' : 'Abend'
}
export function newId(): string {
  const random = Math.random().toString(36).slice(2, 10)
  return `e-${Date.now().toString(36)}-${random}`
}

export function emptySym(): SymValues {
  return { voelle: null, sodbrennen: null, blaehbauch: null, winde: null, schmerz: null }
}

export function blankMeal(now = new Date()): Eintrag {
  return {
    id: '',
    datum: today(now),
    zeit: nowTime(now),
    mahlzeit: guessMeal(now),
    ort: '',
    essen: '',
    getraenke: '',
    portion: '',
    tempo: '',
    zubereitung: [],
    marker: [],
    backHerkunft: '',
    backTeig: '',
    sym: emptySym(),
    beginn: '',
    dauer: '',
    notiz: '',
    erstellt: '',
    geaendert: '',
  }
}

export function blankDay(datum: string): Tag {
  return {
    datum,
    stuhl: '',
    anzahl: null,
    schlaf: '',
    stress: '',
    bewegung: '',
    medikamente: '',
    notiz: '',
    geaendert: '',
  }
}

const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v))
const strList = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
const level = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  return Number.isInteger(n) && n >= 0 && n <= 3 ? n : null
}

/** Fills missing fields so older or imported records render without checks everywhere. */
export function normalizeEntry(raw: Record<string, unknown>): Eintrag {
  const base = blankMeal()
  const sym = (raw.sym && typeof raw.sym === 'object' ? raw.sym : {}) as Record<string, unknown>
  return {
    ...base,
    id: str(raw.id) || newId(),
    datum: str(raw.datum),
    zeit: str(raw.zeit),
    mahlzeit: str(raw.mahlzeit),
    ort: str(raw.ort),
    essen: str(raw.essen),
    getraenke: str(raw.getraenke),
    portion: str(raw.portion),
    tempo: str(raw.tempo),
    zubereitung: strList(raw.zubereitung),
    marker: strList(raw.marker),
    backHerkunft: str(raw.backHerkunft),
    backTeig: str(raw.backTeig),
    sym: {
      voelle: level(sym.voelle),
      sodbrennen: level(sym.sodbrennen),
      blaehbauch: level(sym.blaehbauch),
      winde: level(sym.winde),
      schmerz: level(sym.schmerz),
    },
    beginn: str(raw.beginn),
    dauer: str(raw.dauer),
    notiz: str(raw.notiz),
    erstellt: str(raw.erstellt),
    geaendert: str(raw.geaendert),
  }
}

export function normalizeDay(datum: string, raw: Record<string, unknown>): Tag {
  const n = raw.anzahl
  const anzahl = typeof n === 'number' ? n : typeof n === 'string' && n.trim() !== '' ? Number(n) : null
  return {
    datum,
    stuhl: str(raw.stuhl),
    anzahl: anzahl != null && Number.isFinite(anzahl) ? Math.max(0, Math.min(15, Math.round(anzahl))) : null,
    schlaf: str(raw.schlaf),
    stress: str(raw.stress),
    bewegung: str(raw.bewegung),
    medikamente: str(raw.medikamente),
    notiz: str(raw.notiz),
    geaendert: str(raw.geaendert),
  }
}

export function normalizeDiary(raw: unknown): Tagebuch {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const list = Array.isArray(obj.eintraege) ? obj.eintraege : []
  const seen = new Set<string>()
  const eintraege: Eintrag[] = []
  for (const item of list) {
    if (!item || typeof item !== 'object') continue
    const e = normalizeEntry(item as Record<string, unknown>)
    if (!DATE.test(e.datum)) continue
    if (seen.has(e.id)) e.id = newId()
    seen.add(e.id)
    eintraege.push(e)
  }
  const tage: Record<string, Tag> = {}
  const rawDays = obj.tage && typeof obj.tage === 'object' ? (obj.tage as Record<string, unknown>) : {}
  for (const [d, v] of Object.entries(rawDays)) {
    if (DATE.test(d) && v && typeof v === 'object') tage[d] = normalizeDay(d, v as Record<string, unknown>)
  }
  return { eintraege, tage }
}

export type Scores = { magen: number; darm: number }

/** Strongest stomach and strongest bowel symptom, or null while no symptom is rated. */
export function scores(e: Eintrag): Scores | null {
  const s = e.sym
  if (SYM.every(([k]) => s[k] == null)) return null
  const g = (k: SymKey) => s[k] ?? 0
  return {
    magen: Math.max(g('voelle'), g('sodbrennen')),
    darm: Math.max(g('blaehbauch'), g('winde'), g('schmerz')),
  }
}

export function sortEntries(a: Eintrag, b: Eintrag): number {
  if (a.datum !== b.datum) return a.datum < b.datum ? -1 : 1
  const ta = a.zeit || '99:99'
  const tb = b.zeit || '99:99'
  if (ta !== tb) return ta < tb ? -1 : 1
  return (MEAL_ORDER[a.mahlzeit] ?? 9) - (MEAL_ORDER[b.mahlzeit] ?? 9)
}

export function features(e: Eintrag): [string, string][] {
  const f: [string, string][] = []
  e.marker.forEach((m) => f.push(['Zutat', LABEL[m] || m]))
  if (e.marker.filter((m) => FRUCTAN.includes(m)).length >= 2) f.push(['Kombination', '2 oder mehr Fructan-Quellen'])
  if (e.mahlzeit) f.push(['Mahlzeit', e.mahlzeit])
  if (e.ort) f.push(['Ort', e.ort])
  if (e.portion) f.push(['Portion', e.portion])
  if (e.tempo) f.push(['Tempo', e.tempo])
  e.zubereitung.forEach((z) => f.push(['Zubereitung', z]))
  if (e.mahlzeit === 'Frühstück' && /^\d{2}:\d{2}$/.test(e.zeit)) {
    const hh = Number(e.zeit.slice(0, 2))
    f.push(['Frühstückszeit', hh < 7 ? 'vor 7 Uhr' : hh < 9 ? '7 bis 9 Uhr' : 'ab 9 Uhr'])
  }
  if (e.backHerkunft) f.push(['Backware von', e.backHerkunft])
  if (e.backTeig) f.push(['Teig', e.backTeig])
  return f
}

export type FeatureRow = {
  gruppe: string
  label: string
  n: number
  magenMit: number
  magenOhne: number
  darmMit: number
  darmOhne: number
  diff: number
  auffaellig: boolean
  magenAuffaellig: boolean
  darmAuffaellig: boolean
}

export const MIN_N = 3
export const MIN_DIFF = 0.75

const mean = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0)

/** Compares rated meals with and without each feature. */
export function analyse(entries: Eintrag[]): FeatureRow[] {
  const rated = entries.filter((e) => scores(e))
  const sc = rated.map((e) => scores(e) as Scores)
  const map = new Map<string, { gruppe: string; label: string; idx: Set<number> }>()
  rated.forEach((e, i) => {
    for (const [gruppe, label] of features(e)) {
      const key = `${gruppe}|${label}`
      if (!map.has(key)) map.set(key, { gruppe, label, idx: new Set() })
      map.get(key)!.idx.add(i)
    }
  })
  const rows: FeatureRow[] = []
  for (const v of map.values()) {
    const mit = [...v.idx]
    const ohne = sc.map((_, i) => i).filter((i) => !v.idx.has(i))
    if (!ohne.length) continue
    const magenMit = mean(mit.map((i) => sc[i].magen))
    const magenOhne = mean(ohne.map((i) => sc[i].magen))
    const darmMit = mean(mit.map((i) => sc[i].darm))
    const darmOhne = mean(ohne.map((i) => sc[i].darm))
    const enough = mit.length >= MIN_N
    const magenAuffaellig = enough && magenMit - magenOhne >= MIN_DIFF
    const darmAuffaellig = enough && darmMit - darmOhne >= MIN_DIFF
    rows.push({
      gruppe: v.gruppe,
      label: v.label,
      n: mit.length,
      magenMit,
      magenOhne,
      darmMit,
      darmOhne,
      diff: Math.max(magenMit - magenOhne, darmMit - darmOhne),
      auffaellig: magenAuffaellig || darmAuffaellig,
      magenAuffaellig,
      darmAuffaellig,
    })
  }
  rows.sort((a, b) => Number(b.auffaellig) - Number(a.auffaellig) || b.diff - a.diff || b.n - a.n)
  return rows
}

/** How often symptoms started in each window, counting meals with any symptom above 0. */
export function onsetCounts(entries: Eintrag[]): [string, number][] {
  const withSym = entries.filter((e) => {
    const s = scores(e)
    return s != null && (s.magen > 0 || s.darm > 0)
  })
  const counts: [string, number][] = OPTS.beginn.map((b) => [b, withSym.filter((e) => e.beginn === b).length])
  const unknown = withSym.filter((e) => !OPTS.beginn.includes(e.beginn)).length
  if (unknown) counts.push(['nicht angegeben', unknown])
  return counts
}
