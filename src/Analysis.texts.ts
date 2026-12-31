import type { Language } from './language'

const de = {
  locale: 'de-DE',
  meals: 'Mahlzeiten',
  rated: 'bewertet',
  open: 'offen',
  days: 'Tage',
  tooFew:
    'Sobald mindestens zwei Mahlzeiten mit Beschwerden bewertet sind, erscheint hier der Vergleich. Aussagekräftig wird es nach etwa zwei Wochen.',
  littleData: (min: number) =>
    `Noch wenig Daten. Einzelne Ausreißer verschieben die Werte stark. Erst Merkmale mit mindestens ${min} Mahlzeiten ernst nehmen.`,
  withFeature: 'mit diesem Merkmal',
  without: 'ohne',
  markedKey: (min: number) => `auffällig: mind. ${min} Mahlzeiten und 0,75 Punkte schlechter`,
  withWithout: 'mit / ohne',
  marked: 'auffällig',
  few: 'wenig Daten',
  stomach: 'Magen',
  bowel: 'Darm',
  onsetHeading: 'Wann beginnen die Beschwerden?',
  onsetNote:
    'Früh (unter 2 h) spricht eher für den Magen: Menge, Fett, Tempo. Spät (2 bis 6 h) eher für Gärung im Darm.',
}

export const TEXTS: Record<Language, typeof de> = {
  de,
  en: {
    locale: 'en-GB',
    meals: 'meals',
    rated: 'rated',
    open: 'open',
    days: 'days',
    tooFew:
      'The comparison appears here when at least two meals have rated symptoms. It becomes meaningful after about two weeks.',
    littleData: (min) =>
      `There is little data so far. Single unusual meals change the values a lot. Only trust features with at least ${min} meals.`,
    withFeature: 'with this feature',
    without: 'without',
    markedKey: (min) => `stands out: at least ${min} meals and 0.75 points worse`,
    withWithout: 'with / without',
    marked: 'stands out',
    few: 'little data',
    stomach: 'Stomach',
    bowel: 'Bowel',
    onsetHeading: 'When do the symptoms start?',
    onsetNote:
      'An early start (under 2 h) points to the stomach: amount, fat, speed. A late start (2 to 6 h) points to fermentation in the bowel.',
  },
}
