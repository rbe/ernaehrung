import type { Language } from '../language'

const de = {
  title: 'Wohnungen',
  sub: 'Heimwohnungen und Reisewohnungen.',
  newFlat: 'Neue Wohnung',
  editFlat: 'Wohnung bearbeiten',
  none: 'Noch keine Wohnung angelegt. Lege sie mit „Neue Wohnung“ an.',
  confirmDelete: (name: string) =>
    `Wohnung „${name}“ löschen? Auch die Anwesenheiten, Mahlzeiten und Reisen dieser Wohnung werden gelöscht.`,
  primary: 'Primär',
  name: 'Name',
  address: 'Adresse (optional)',
  type: 'Typ',
  primaryFlat: 'Primäre Wohnung',
  notes: 'Notizen (optional)',
}

type FlatTexts = typeof de

const en: FlatTexts = {
  title: 'Flats',
  sub: 'Home flats and travel flats.',
  newFlat: 'New flat',
  editFlat: 'Edit flat',
  none: 'No flat yet. Add one with “New flat”.',
  confirmDelete: (name) =>
    `Delete the flat “${name}”? This also deletes who is there, the meals, and the trips of this flat.`,
  primary: 'Primary',
  name: 'Name',
  address: 'Address (optional)',
  type: 'Type',
  primaryFlat: 'Primary flat',
  notes: 'Notes (optional)',
}

export const FLAT_TEXTS: Record<Language, FlatTexts> = { de, en }
