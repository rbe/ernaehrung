import type { FridgeItem, FridgeItemInput } from '../../shared/types'
import type { Language } from '../language'

/** What a person types about an ingredient. An empty field is ''. */
export type FridgeDraft = { quantity: string; unit: string; expiresAt: string }

export const EMPTY_DRAFT: FridgeDraft = { quantity: '', unit: '', expiresAt: '' }

/** True for a real calendar day. The API can store another text. */
export function isDayKey(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false
  const time = Date.parse(`${text}T00:00:00Z`)
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(text)
}

export function draftOf({ quantity = '', unit = '', expiresAt = '' }: FridgeItem): FridgeDraft {
  return { quantity, unit, expiresAt: isDayKey(expiresAt) ? expiresAt : '' }
}

/** The body to store: without the empty fields. */
export function inputOf(draft: FridgeDraft): FridgeItemInput {
  const [quantity, unit] = [draft.quantity.trim(), draft.unit.trim()]
  return {
    ...(quantity && { quantity }),
    ...(unit && { unit }),
    ...(draft.expiresAt && { expiresAt: draft.expiresAt }),
  }
}

const normalized = (name: string) => name.trim().toLowerCase()

export function isInFridge(items: FridgeItem[], name: string): boolean {
  return items.some((item) => normalized(item.ingredient) === normalized(name))
}

export function isExpired({ expiresAt = '' }: FridgeItem, today: string): boolean {
  return isDayKey(expiresAt) && expiresAt < today
}

// A text that is no day stands after each day, as an item without a date does.
const dayOf = ({ expiresAt = '' }: FridgeItem) => (isDayKey(expiresAt) ? expiresAt : '9999-12-31')

/** What expires first stands first, then by name. */
export function byExpiry(items: FridgeItem[], language: Language): FridgeItem[] {
  return [...items].sort(
    (a, b) => dayOf(a).localeCompare(dayOf(b)) || a.ingredient.localeCompare(b.ingredient, language),
  )
}

/** Each item with a key that stays when the order changes. A stored list can hold a name twice. */
export function withKeys(items: FridgeItem[]): { key: string; item: FridgeItem }[] {
  const seen = new Map<string, number>()
  return items.map((item) => {
    const name = normalized(item.ingredient)
    const count = (seen.get(name) ?? 0) + 1
    seen.set(name, count)
    return { key: `${count} ${name}`, item }
  })
}
