import type { Language } from './language'

const de = {
  saving: 'Wird gespeichert …',
  saved: 'Gespeichert.',
  invalid: 'Noch nicht gespeichert: Ein Feld fehlt oder passt nicht.',
  retry: 'Noch einmal speichern',
  done: 'Fertig',
  discard: 'Ohne Speichern schließen',
  undo: 'Änderungen verwerfen',
}

const en: typeof de = {
  saving: 'Saving …',
  saved: 'Saved.',
  invalid: 'Not saved yet: a field is missing or does not fit.',
  retry: 'Try to save again',
  done: 'Done',
  discard: 'Close without saving',
  undo: 'Discard the changes',
}

export const SAVE_TEXTS: Record<Language, typeof de> = { de, en }
