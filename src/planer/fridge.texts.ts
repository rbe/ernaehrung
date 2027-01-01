import type { Language } from '../language'

const de = {
  title: 'Kühlschrank',
  sub: 'Was in jeder Wohnung schon da ist. Diese Zutaten stehen nicht auf der Einkaufsliste dieser Wohnung.',
  howItCounts:
    'Ein- und Mehrzahl gelten als gleich: „Ei“ zählt auch für „Eier“. Die Menge und das Datum ändern die Einkaufsliste nicht: Was hier steht, gilt als vorhanden.',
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
  sub: 'What each flat already has. These ingredients are not on the shopping list of that flat.',
  howItCounts:
    'A German name counts in the singular and the plural: “Ei” also counts for “Eier”. The amount and the date do not change the shopping list: what is entered here counts as at home.',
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
