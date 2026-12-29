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

export type Scores = { magen: number; darm: number }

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

export const MARKER_GROUPS: { name: string; items: [string, string][] }[]
export const LABEL: Record<string, string>
export const BACK: Set<string>
export const FRUCTAN: string[]
export const SYM: [SymKey, string][]
export const OPTS: Record<
  | 'mahlzeit'
  | 'ort'
  | 'portion'
  | 'tempo'
  | 'zubereitung'
  | 'backHerkunft'
  | 'backTeig'
  | 'beginn'
  | 'schlaf'
  | 'stress'
  | 'stuhl',
  string[]
>
export const DATE: RegExp
export const MIN_N: number
export const MIN_DIFF: number

export function today(now?: Date): string
export function nowTime(now?: Date): string
export function guessMeal(now?: Date): string
export function newId(): string
export function emptySym(): SymValues
export function blankMeal(now?: Date): Eintrag
export function blankDay(datum: string): Tag
export function normalizeEntry(raw: Record<string, unknown>): Eintrag
export function normalizeDay(datum: string, raw: Record<string, unknown>): Tag
export function normalizeDiary(raw: unknown): Tagebuch
export function scores(e: Eintrag): Scores | null
export function sortEntries(a: Eintrag, b: Eintrag): number
export function features(e: Eintrag): [string, string][]
export function analyse(entries: Eintrag[]): FeatureRow[]
export function onsetCounts(entries: Eintrag[]): [string, number][]
