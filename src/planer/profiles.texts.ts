import type { Language } from '../language'

const de = {
  title: 'Ernährungsprofile',
  sub: 'Ein Profil sagt, was eine Person isst und was nicht.',
  newProfile: 'Neues Profil',
  editProfile: 'Profil bearbeiten',
  none: 'Noch keine Profile angelegt. Lege eines mit „Neues Profil“ an.',
  confirmDelete: (name: string) => `Profil „${name}“ löschen? Das kann nicht rückgängig gemacht werden.`,
  assigned: (names: string) => `Zugewiesen: ${names}`,
  excluded: 'Ausgeschlossen:',
  cuisines: (names: string) => `Küchen: ${names}`,
  name: 'Name',
  description: 'Beschreibung',
  excludedField: 'Ausgeschlossene Zutaten (kommagetrennt)',
  cuisinesField: 'Küchen (kommagetrennt)',
  complexity: 'Komplexität (1–3)',
  maxPrep: 'Max. Zubereitungszeit (Min.)',
  assignedTo: 'Zugewiesen an',
}

type ProfileTexts = typeof de

const en: ProfileTexts = {
  title: 'Profiles',
  sub: 'A profile says what a person eats and what not.',
  newProfile: 'New profile',
  editProfile: 'Edit profile',
  none: 'No profiles yet. Add one with “New profile”.',
  confirmDelete: (name) => `Delete the profile “${name}”? You cannot undo this.`,
  assigned: (names) => `Assigned to: ${names}`,
  excluded: 'Excluded:',
  cuisines: (names) => `Cuisines: ${names}`,
  name: 'Name',
  description: 'Description',
  excludedField: 'Excluded ingredients (separated by commas)',
  cuisinesField: 'Cuisines (separated by commas)',
  complexity: 'Complexity (1–3)',
  maxPrep: 'Max. cooking time (min)',
  assignedTo: 'Assigned to',
}

export const PROFILE_TEXTS: Record<Language, ProfileTexts> = { de, en }
