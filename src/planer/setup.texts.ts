import type { Language } from '../language'
import type { SetupStep } from './setupSteps'

type StepText = { label: string; heading: string; hint: string }

const de = {
  title: 'Essen einrichten',
  skip: 'Überspringen',
  stepList: 'Einrichtungsschritte',
  done: '(erledigt)',
  again: 'Einrichtung erneut durchgehen',
  back: 'Zurück',
  next: 'Weiter',
  steps: {
    persons: {
      label: 'Personen',
      heading: 'Wer plant mit?',
      hint: 'Lege die Personen an, für die geplant wird, und gib jeder eine Farbe.',
    },
    flats: {
      label: 'Wohnungen',
      heading: 'Eure Wohnungen',
      hint: 'Zwei Heimwohnungen und optional eine Reisewohnung.',
    },
    profiles: {
      label: 'Profile',
      heading: 'Ernährungsprofile',
      hint: 'Jede Person bekommt ein Startprofil — anpassen kannst du es später.',
    },
    done: { label: 'Fertig', heading: 'Alles bereit', hint: 'Kurze Zusammenfassung, danach geht es zum Wochenplan.' },
  } as Record<SetupStep, StepText>,
  noFlats: 'Noch keine Wohnung angelegt. Ohne Wohnung lassen sich weder Anwesenheit noch Einkauf planen.',
  suggestions: 'Vorschläge',
  /** The names that a press stores, when the owner keeps them. */
  firstFlat: 'Wohnung A',
  secondFlat: 'Wohnung B',
  travelFlat: 'Reisewohnung',
  takeFlat: (name: string) => `${name} übernehmen`,
  noPersons: 'Noch keine Person angelegt.',
  colourFor: (name: string) => `Farbe für ${name}`,
  twoPersons: 'Der Planer ist auf zwei Personen ausgelegt. Du kannst trotzdem weitermachen und später ergänzen.',
  addPersonFirst: 'Lege zuerst im Schritt „Personen“ mindestens eine Person an.',
  profileFor: (name: string) => `Profil für ${name}`,
  noProfileChoice: 'Kein Profil',
  personCount: (count: number) => (count === 1 ? '1 Person angelegt' : `${count} Personen angelegt`),
  flatCount: (count: number) => (count === 1 ? '1 Wohnung angelegt' : `${count} Wohnungen angelegt`),
  noProfile: 'kein Profil',
}

type SetupTexts = typeof de

const en: SetupTexts = {
  title: 'Set up meals',
  skip: 'Skip',
  stepList: 'Setup steps',
  done: '(done)',
  again: 'Go through the setup again',
  back: 'Back',
  next: 'Next',
  steps: {
    persons: {
      label: 'People',
      heading: 'Who plans with you?',
      hint: 'Add the people you plan for, and give each one a colour.',
    },
    flats: { label: 'Flats', heading: 'Your flats', hint: 'Two home flats, and a travel flat if you like.' },
    profiles: {
      label: 'Profiles',
      heading: 'Profiles',
      hint: 'Each person gets a first profile. You can change it later.',
    },
    done: { label: 'Done', heading: 'All set', hint: 'A short summary. Then you go to the week plan.' },
  },
  noFlats: 'No flat yet. Without a flat you cannot plan who is there or what to buy.',
  suggestions: 'Suggestions',
  firstFlat: 'Flat A',
  secondFlat: 'Flat B',
  travelFlat: 'Travel flat',
  takeFlat: (name) => `Add ${name}`,
  noPersons: 'No people yet.',
  colourFor: (name) => `Colour for ${name}`,
  twoPersons: 'The planner is made for two people. You can go on and add them later.',
  addPersonFirst: 'First add at least one person in the step “People”.',
  profileFor: (name) => `Profile for ${name}`,
  noProfileChoice: 'No profile',
  personCount: (count) => (count === 1 ? '1 person added' : `${count} people added`),
  flatCount: (count) => (count === 1 ? '1 flat added' : `${count} flats added`),
  noProfile: 'no profile',
}

export const SETUP_TEXTS: Record<Language, SetupTexts> = { de, en }
