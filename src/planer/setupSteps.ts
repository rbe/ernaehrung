import type { Onboarding } from '../../shared/types'

export type SetupStep = Onboarding['currentStep']

export const SETUP_STEPS: SetupStep[] = ['persons', 'flats', 'profiles', 'done']

export const STEP_TEXT: Record<SetupStep, { label: string; heading: string; hint: string }> = {
  persons: {
    label: 'Personen',
    heading: 'Wer plant mit?',
    hint: 'Lege die Personen an, für die geplant wird, und gib jeder eine Farbe.',
  },
  flats: { label: 'Wohnungen', heading: 'Eure Wohnungen', hint: 'Zwei Heimwohnungen und optional eine Reisewohnung.' },
  profiles: {
    label: 'Profile',
    heading: 'Ernährungsprofile',
    hint: 'Jede Person bekommt ein Startprofil — anpassen kannst du es später.',
  },
  done: { label: 'Fertig', heading: 'Alles bereit', hint: 'Kurze Zusammenfassung, danach geht es zum Wochenplan.' },
}
