import { BACK, DATE, type Eintrag } from './model'

/** What the form of a meal holds: the entry without what the server sets. */
export type MealContent = Omit<Eintrag, 'id' | 'erstellt' | 'geaendert'>

const TEXT_FIELDS = ['essen', 'getraenke', 'dauer', 'notiz'] as const

/** The record without the named fields. */
export function without<T extends object, K extends keyof T>(record: T, ...names: K[]): Omit<T, K> {
  const entries = Object.entries(record).filter(([name]) => !names.includes(name as K))
  return Object.fromEntries(entries) as Omit<T, K>
}

export const contentOf = (entry: Eintrag): MealContent => without(entry, 'id', 'erstellt', 'geaendert')

export const isBread = ({ marker }: MealContent) => marker.some((m) => BACK.has(m))

/** The content as the server stores it. */
export function contentToStore(form: MealContent): MealContent {
  const trimmed = Object.fromEntries(TEXT_FIELDS.map((field) => [field, form[field].trim()]))
  return { ...form, ...trimmed, ...(!isBread(form) && { backHerkunft: '', backTeig: '' }) }
}

export type MealProblem = 'date' | 'empty'

export function problemOf(form: MealContent): MealProblem | undefined {
  if (!DATE.test(form.datum)) return 'date'
  if (!form.essen.trim() && form.marker.length === 0) return 'empty'
  return undefined
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** The fields of `next` that differ from `base`, also inside `sym`. */
export function changedFields<T extends object>(base: T, next: T): Partial<T> {
  const before = base as Record<string, unknown>
  const changes = Object.entries(next).flatMap(([key, value]) => {
    if (JSON.stringify(value) === JSON.stringify(before[key])) return []
    if (isRecord(value) && isRecord(before[key])) return [[key, changedFields(before[key], value)]]
    return [[key, value]]
  })
  return Object.fromEntries(changes) as Partial<T>
}
