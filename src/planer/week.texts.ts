import type { Language } from '../language'

const de = {
  title: 'Wochenplan',
  sub: 'Wer ist wann in welcher Wohnung. „Planen“ öffnet die Mahlzeiten des Tages.',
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
  cell: (person: string, date: string) => `Wohnung von ${person} am ${date}`,
  travelTo: (flat: string) => `${flat} (Reise)`,
  nowhere: '–',
  meals: 'Mahlzeiten',
  plan: 'Planen',
  planDay: (date: string) => `Mahlzeiten am ${date} planen`,
  planDayAt: (date: string, flat: string) => `Mahlzeiten am ${date} in ${flat} planen`,
}

type WeekTexts = typeof de

const en: WeekTexts = {
  title: 'Week plan',
  sub: 'Who is in which flat, and when. “Plan” opens the meals of the day.',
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
  cell: (person, date) => `Flat of ${person} on ${date}`,
  travelTo: (flat) => `${flat} (trip)`,
  nowhere: '–',
  meals: 'Meals',
  plan: 'Plan',
  planDay: (date) => `Plan the meals on ${date}`,
  planDayAt: (date, flat) => `Plan the meals on ${date} at ${flat}`,
}

export const WEEK_TEXTS: Record<Language, WeekTexts> = { de, en }
