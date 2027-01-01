import type { Language } from '../language'

const de = {
  failed: 'Das hat nicht geklappt.',
  noAnswer: 'Der Server antwortet nicht.',
  serverError: (status: number) => `Der Server meldet den Fehler ${status}.`,
  loading: 'Lädt …',
  reload: 'Erneut laden',
  retry: 'Noch einmal speichern',
  nameMissing: 'Noch nicht gespeichert: Der Name fehlt.',
  create: 'Anlegen',
  saving: 'Speichern …',
  cancel: 'Abbrechen',
  edit: 'Bearbeiten',
  remove: 'Entfernen',
  delete: 'Löschen',
  editNamed: (name: string) => `${name} bearbeiten`,
  deleteNamed: (name: string) => `${name} löschen`,
  toWeek: 'Zum Wochenplan',
  unknown: 'Unbekannt',
  noDayChosen: 'Kein Tag gewählt.',
  wholeNumber: (max: number) => `Bitte eine ganze Zahl von 0 bis ${max} eingeben.`,
}

export type CommonTexts = typeof de

const en: CommonTexts = {
  failed: 'That did not work.',
  noAnswer: 'The server does not answer.',
  serverError: (status) => `The server reports error ${status}.`,
  loading: 'Loading …',
  reload: 'Load again',
  retry: 'Try to save again',
  nameMissing: 'Not saved yet: the name is missing.',
  create: 'Create',
  saving: 'Saving …',
  cancel: 'Cancel',
  edit: 'Edit',
  remove: 'Remove',
  delete: 'Delete',
  editNamed: (name) => `Edit ${name}`,
  deleteNamed: (name) => `Delete ${name}`,
  toWeek: 'Go to the week plan',
  unknown: 'Unknown',
  noDayChosen: 'No day chosen.',
  wholeNumber: (max) => `Please enter a whole number from 0 to ${max}.`,
}

export const COMMON: Record<Language, CommonTexts> = { de, en }
