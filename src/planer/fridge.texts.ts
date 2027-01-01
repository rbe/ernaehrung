import type { Language } from '../language'

const de = {
  title: 'Kühlschrank',
  sub: 'Was in jeder Wohnung schon da ist. Die Einkaufsliste zieht es ab.',
  howItCounts:
    'Ein- und Mehrzahl gelten als gleich: „Ei“ zählt auch für „Eier“. Sind 2 Eier da und 6 nötig, stehen 4 auf der Einkaufsliste. Ohne Menge, oder wenn die Einheiten nicht zusammenpassen, gilt die Zutat als genug. Das Datum ändert die Einkaufsliste nicht.',
  noFlat: 'Noch keine Wohnung angelegt.',
  toFlats: 'Zu den Wohnungen',
  empty: 'Hier ist noch nichts eingetragen.',
  ingredient: 'Zutat',
  quantity: 'Menge (optional)',
  unit: 'Einheit (optional)',
  expiresAt: 'Haltbar bis (optional)',
  add: 'Hinzufügen',
  addTo: (flat: string) => `Zutat in ${flat} eintragen`,
  alreadyThere: (name: string) => `„${name}“ steht schon in der Liste. Ändere dort den Eintrag.`,
  bestBefore: (date: string) => `haltbar bis ${date}`,
  expired: 'Abgelaufen',
  removeNamed: (name: string) => `${name} entfernen`,
}

type FridgeTexts = typeof de

const en: FridgeTexts = {
  title: 'Fridge',
  sub: 'What each flat already has. The shopping list subtracts it.',
  howItCounts:
    'A German name counts in the singular and the plural: “Ei” also counts for “Eier”. With 2 eggs at home and 6 needed, the shopping list shows 4. Without an amount, or when the units do not fit together, the ingredient counts as enough. The date does not change the shopping list.',
  noFlat: 'No flat yet.',
  toFlats: 'Go to the flats',
  empty: 'Nothing is entered here yet.',
  ingredient: 'Ingredient',
  quantity: 'Amount (optional)',
  unit: 'Unit (optional)',
  expiresAt: 'Best before (optional)',
  add: 'Add',
  addTo: (flat) => `Add an ingredient to ${flat}`,
  alreadyThere: (name) => `“${name}” is already in the list. Change the entry there.`,
  bestBefore: (date) => `best before ${date}`,
  expired: 'Expired',
  removeNamed: (name) => `Remove ${name}`,
}

export const FRIDGE_TEXTS: Record<Language, FridgeTexts> = { de, en }
