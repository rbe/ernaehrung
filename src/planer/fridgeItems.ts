import type { FridgeItem, FridgeItemInput } from '../../shared/types'
import type { Language } from '../language'

/** What a person types about an ingredient. An empty field is ''. */
export type FridgeDraft = { quantity: string; unit: string; expiresAt: string }

export const EMPTY_DRAFT: FridgeDraft = { quantity: '', unit: '', expiresAt: '' }

/** The assistant and the API can store another text than a day. */
export const isDayKey = (text: string) => /^\d{4}-\d{2}-\d{2}$/.test(text)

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
