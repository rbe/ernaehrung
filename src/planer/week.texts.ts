import type { Language } from '../language'

const de = {
  title: 'Wochenplan',
  sub: 'Wer ist wann in welcher Wohnung.',
  noPersons: 'Noch keine Personen angelegt.',
  addPersons: 'Personen anlegen',
  noFlats: 'Noch keine Wohnungen angelegt.',
  manageFlats: 'Wohnungen verwalten',
  startSetup: 'Einrichtung starten',
  trips: 'Reisen diese Woche',
  trip: 'Reise',
  travelFlat: 'Reisewohnung',
  navigation: 'Wochennavigation',
  previous: 'Vorherige Woche',
  today: 'Heute',
  next: 'Nächste Woche',
  table: 'Anwesenheit nach Person und Tag',
  person: 'Person',
  cellAt: (person: string, date: string, flat: string) => `${person} am ${date} bei ${flat}`,
  cellEmpty: (person: string, date: string) => `${person} am ${date} ohne Eintrag`,
  travel: '(Reise)',
  setPresence: 'Anwesenheit setzen',
  openDay: 'Tag öffnen',
  flat: 'Wohnung',
  noEntry: '— Kein Eintrag —',
}

type WeekTexts = typeof de

const en: WeekTexts = {
  title: 'Week plan',
  sub: 'Who is in which flat, and when.',
  noPersons: 'No people yet.',
  addPersons: 'Add people',
  noFlats: 'No flats yet.',
  manageFlats: 'Manage flats',
  startSetup: 'Start the setup',
  trips: 'Trips this week',
  trip: 'Trip',
  travelFlat: 'Travel flat',
  navigation: 'Week navigation',
  previous: 'Previous week',
  today: 'Today',
  next: 'Next week',
  table: 'Presence by person and day',
  person: 'Person',
  cellAt: (person, date, flat) => `${person} on ${date} at ${flat}`,
  cellEmpty: (person, date) => `${person} on ${date} without an entry`,
  travel: '(Trip)',
  setPresence: 'Set presence',
  openDay: 'Open day',
  flat: 'Flat',
  noEntry: '— No entry —',
}

export const WEEK_TEXTS: Record<Language, WeekTexts> = { de, en }
