import type { Language } from '../language'

const de = {
  title: 'Einkaufsliste',
  sub: 'Aus den geplanten Mahlzeiten der Woche. Was im Kühlschrank steht, ist schon abgezogen.',
  empty:
    'Keine Einkäufe in dieser Woche. Es zählen nur Zutaten von geplanten Mahlzeiten an Tagen, an denen jemand in der Wohnung ist.',
  unknownFlat: 'Unbekannte Wohnung',
  unassigned: (count: number) =>
    count === 1
      ? '1 Eintrag konnte keiner Person zugewiesen werden.'
      : `${count} Einträge konnten keiner Person zugewiesen werden.`,
  checkPresence: 'Prüfe die Anwesenheiten im',
  weekPlan: 'Wochenplan',
  nobody: 'Niemand zugewiesen',
  buyFresh: 'Frisch einkaufen',
  bringFrom: (flat: string) => `Mitbringen aus ${flat}`,
  toFridge: 'Was schon da ist, im Kühlschrank eintragen',
  neededBy: (date: string) => `bis ${date}`,
}

type ShoppingTexts = typeof de

const en: ShoppingTexts = {
  title: 'Shopping list',
  sub: 'From the meals that are planned for the week. What is in the fridge is already subtracted.',
  empty: 'Nothing to buy this week. Only ingredients of planned meals count, on days when someone is in the flat.',
  unknownFlat: 'Unknown flat',
  unassigned: (count) =>
    count === 1 ? '1 item could not be given to a person.' : `${count} items could not be given to a person.`,
  checkPresence: 'Check who is there in the',
  weekPlan: 'week plan',
  nobody: 'Nobody assigned',
  buyFresh: 'Buy fresh',
  bringFrom: (flat) => `Bring from ${flat}`,
  toFridge: 'Enter what is at home in the fridge',
  neededBy: (date) => `by ${date}`,
}

export const SHOPPING_TEXTS: Record<Language, ShoppingTexts> = { de, en }
