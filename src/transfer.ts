import {
  DATE,
  LABEL,
  OPTS,
  blankDay,
  newId,
  normalizeDiary,
  scores,
  sortEntries,
  type Eintrag,
  type SymKey,
  type Tag,
  type Tagebuch,
} from './model'
import { TEXTS, type ImportProblem } from './transfer.texts'

/** A file that cannot be imported. The page shows the text of `problem` in its language. */
export class ImportError extends Error {
  readonly problem: ImportProblem

  constructor(problem: ImportProblem) {
    super(TEXTS.de[problem])
    this.problem = problem
  }
}

/** Same columns as the CSV the Claude artifact exports, so both directions work. */
export const CSV_HEAD = [
  'Datum',
  'Uhrzeit',
  'Mahlzeit',
  'Ort',
  'Essen',
  'Getränke',
  'Portion',
  'Tempo',
  'Zubereitung',
  'Zutaten-Marker',
  'Backware von',
  'Teig',
  'Völlegefühl',
  'Sodbrennen',
  'Blähbauch',
  'Winde',
  'Bauchschmerz',
  'Magen max',
  'Darm max',
  'Beginn',
  'Dauer',
  'Notiz',
  'Stuhl (Bristol)',
  'Stuhl Anzahl',
  'Schlaf',
  'Stress',
  'Tag Notiz',
]

const SYM_COLUMNS: [string, SymKey][] = [
  ['Völlegefühl', 'voelle'],
  ['Sodbrennen', 'sodbrennen'],
  ['Blähbauch', 'blaehbauch'],
  ['Winde', 'winde'],
  ['Bauchschmerz', 'schmerz'],
]

function escapeCell(value: unknown): string {
  const s = value == null ? '' : String(value)
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function dayNote(t: Tag | undefined): string {
  if (!t) return ''
  return [t.bewegung, t.medikamente, t.notiz].filter(Boolean).join(' · ')
}

export function toCsv(diary: Tagebuch): string {
  const rows = diary.eintraege
    .slice()
    .sort(sortEntries)
    .map((e) => {
      const sc = scores(e)
      const t = diary.tage[e.datum]
      return [
        e.datum,
        e.zeit,
        e.mahlzeit,
        e.ort,
        e.essen,
        e.getraenke,
        e.portion,
        e.tempo,
        e.zubereitung.join(', '),
        e.marker.map((m) => LABEL[m] || m).join(', '),
        e.backHerkunft,
        e.backTeig,
        e.sym.voelle,
        e.sym.sodbrennen,
        e.sym.blaehbauch,
        e.sym.winde,
        e.sym.schmerz,
        sc ? sc.magen : '',
        sc ? sc.darm : '',
        e.beginn,
        e.dauer,
        e.notiz,
        t?.stuhl ?? '',
        t?.anzahl ?? '',
        t?.schlaf ?? '',
        t?.stress ?? '',
        dayNote(t),
      ]
    })
  return `\uFEFF${[CSV_HEAD, ...rows].map((r) => r.map(escapeCell).join(';')).join('\r\n')}`
}

export function toJson(diary: Tagebuch): string {
  return `${JSON.stringify({ format: 'ernaehrung-tagebuch', version: 1, ...diary }, null, 2)}\n`
}

/** RFC 4180 style reader with a configurable delimiter. */
export function parseCsvRows(text: string, delimiter = ';'): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  const src = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < src.length; i += 1) {
    const c = src[i]
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          cell += '"'
          i += 1
        } else quoted = false
      } else cell += c
    } else if (c === '"') quoted = true
    else if (c === delimiter) {
      row.push(cell)
      cell = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i += 1
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += c
  }
  if (cell !== '' || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''))
}

/**
 * Splits a ", "-joined list back into known labels. Several labels contain
 * ", " themselves (e.g. "Toast, Weißbrot"), so the longest match wins.
 */
export function splitKnown(value: string, known: string[]): { found: string[]; unknown: string[] } {
  const parts = value
    .split(', ')
    .map((p) => p.trim())
    .filter(Boolean)
  const set = new Set(known)
  const found: string[] = []
  const unknown: string[] = []
  let i = 0
  while (i < parts.length) {
    let matched = 0
    for (let len = Math.min(4, parts.length - i); len >= 1; len -= 1) {
      if (set.has(parts.slice(i, i + len).join(', '))) {
        matched = len
        break
      }
    }
    if (matched) {
      found.push(parts.slice(i, i + matched).join(', '))
      i += matched
    } else {
      unknown.push(parts[i])
      i += 1
    }
  }
  return { found, unknown }
}

const ID_BY_LABEL: Record<string, string> = Object.fromEntries(Object.entries(LABEL).map(([id, label]) => [label, id]))

function level(v: string | undefined): number | null {
  if (v == null || v.trim() === '') return null
  const n = Number(v)
  return Number.isInteger(n) && n >= 0 && n <= 3 ? n : null
}

export type ImportResult = { diary: Tagebuch; skipped: number; unknownLabels: string[] }

export function fromCsv(text: string): ImportResult {
  const firstLine = text.replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0] || ''
  const delimiter = firstLine.includes(';') ? ';' : ','
  const rows = parseCsvRows(text, delimiter)
  if (!rows.length) throw new ImportError('empty')
  const head = rows[0].map((h) => h.trim())
  const col = (name: string) => head.indexOf(name)
  if (col('Datum') < 0 || col('Essen') < 0) throw new ImportError('columns')
  const get = (r: string[], name: string) => {
    const i = col(name)
    return i < 0 ? '' : (r[i] ?? '').trim()
  }
  const eintraege: Eintrag[] = []
  const tage: Record<string, Tag> = {}
  const unknownLabels = new Set<string>()
  let skipped = 0
  for (const r of rows.slice(1)) {
    const datum = get(r, 'Datum')
    if (!DATE.test(datum)) {
      skipped += 1
      continue
    }
    const markers = splitKnown(get(r, 'Zutaten-Marker'), Object.keys(ID_BY_LABEL))
    markers.unknown.forEach((u) => unknownLabels.add(u))
    const prep = splitKnown(get(r, 'Zubereitung'), OPTS.zubereitung)
    prep.unknown.forEach((u) => unknownLabels.add(u))
    const sym = Object.fromEntries(SYM_COLUMNS.map(([name, key]) => [key, level(get(r, name))])) as Eintrag['sym']
    eintraege.push({
      id: newId(),
      datum,
      zeit: get(r, 'Uhrzeit'),
      mahlzeit: get(r, 'Mahlzeit'),
      ort: get(r, 'Ort'),
      essen: get(r, 'Essen'),
      getraenke: get(r, 'Getränke'),
      portion: get(r, 'Portion'),
      tempo: get(r, 'Tempo'),
      zubereitung: prep.found,
      marker: markers.found.map((l) => ID_BY_LABEL[l]),
      backHerkunft: get(r, 'Backware von'),
      backTeig: get(r, 'Teig'),
      sym,
      beginn: get(r, 'Beginn'),
      dauer: get(r, 'Dauer'),
      notiz: get(r, 'Notiz'),
      erstellt: '',
      geaendert: '',
    })
    const stuhl = get(r, 'Stuhl (Bristol)')
    const anzahl = get(r, 'Stuhl Anzahl')
    const schlaf = get(r, 'Schlaf')
    const stress = get(r, 'Stress')
    const notiz = get(r, 'Tag Notiz')
    if (stuhl || anzahl || schlaf || stress || notiz) {
      tage[datum] = {
        ...blankDay(datum),
        stuhl,
        anzahl: anzahl === '' || !Number.isFinite(Number(anzahl)) ? null : Number(anzahl),
        schlaf,
        stress,
        notiz,
      }
    }
  }
  return { diary: { eintraege, tage }, skipped, unknownLabels: [...unknownLabels] }
}

export function fromJson(text: string): ImportResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new ImportError('json')
  }
  const raw = (
    parsed && typeof parsed === 'object' && 'data' in parsed ? (parsed as { data: unknown }).data : parsed
  ) as Record<string, unknown>
  if (!raw || !Array.isArray(raw.eintraege)) throw new ImportError('list')
  const diary = normalizeDiary(raw)
  return { diary, skipped: raw.eintraege.length - diary.eintraege.length, unknownLabels: [] }
}

function entryKey(e: Eintrag): string {
  return [e.datum, e.zeit, e.mahlzeit, e.essen.trim().toLowerCase()].join('|')
}

export type MergeResult = { diary: Tagebuch; added: number; duplicates: number; days: number }

/** Adds imported meals that are not there yet and fills in day records. */
export function mergeDiaries(current: Tagebuch, incoming: Tagebuch): MergeResult {
  const ids = new Set(current.eintraege.map((e) => e.id))
  const keys = new Set(current.eintraege.map(entryKey))
  const eintraege = current.eintraege.slice()
  let added = 0
  let duplicates = 0
  for (const e of incoming.eintraege) {
    if (ids.has(e.id) || keys.has(entryKey(e))) {
      duplicates += 1
      continue
    }
    eintraege.push(e)
    ids.add(e.id)
    keys.add(entryKey(e))
    added += 1
  }
  const tage = { ...current.tage }
  let days = 0
  for (const [d, t] of Object.entries(incoming.tage)) {
    const old = tage[d]
    if (!old) {
      tage[d] = t
      days += 1
      continue
    }
    const merged: Tag = { ...old }
    let changed = false
    for (const key of ['stuhl', 'schlaf', 'stress', 'bewegung', 'medikamente', 'notiz'] as const) {
      if (!merged[key] && t[key]) {
        merged[key] = t[key]
        changed = true
      }
    }
    if (merged.anzahl == null && t.anzahl != null) {
      merged.anzahl = t.anzahl
      changed = true
    }
    if (changed) {
      tage[d] = merged
      days += 1
    }
  }
  return { diary: { eintraege, tage }, added, duplicates, days }
}
