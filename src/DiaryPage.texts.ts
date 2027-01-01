import type { Language } from './language'

const de = {
  title: 'Verträglichkeitstagebuch',
  sub: 'Was du isst, wie es dir danach geht, und welche Muster sich daraus ergeben. Das Tagebuch liegt in einer Datei auf diesem Rechner.',
  areas: 'Bereiche',
  tabs: {
    eintragen: 'Eintragen',
    verlauf: 'Verlauf',
    auswertung: 'Auswertung',
    anleitung: 'Anleitung',
    daten: 'Daten',
  },
  entryKind: 'Art des Eintrags',
  modes: { meal: 'Mahlzeit', day: 'Tag (Stuhlgang, Schlaf, Stress)' },
  history: 'Verlauf',
  analysis: 'Auswertung',
  analysisIntro:
    'Vergleicht Mahlzeiten mit und ohne ein Merkmal. Magen = Völlegefühl, Druck, Sodbrennen. Darm = Blähbauch, Winde, Krämpfe. Jeweils das stärkste Symptom, 0 bis 3.',
  loadFailed: 'Die lokale Tagebuchdatei ließ sich nicht lesen. Starte die App mit',
  or: 'oder',
  loadFailedEnd: ', damit sie lokal speichern kann.',
  retry: 'Erneut versuchen',
  reload: 'Neu laden',
  loading: 'Tagebuch wird geladen …',
  problems: {
    conflict: 'Die Tagebuchdatei wurde außerhalb dieses Fensters geändert. Lade neu und importiere dann noch einmal.',
    write: 'Die Änderung wurde nicht gespeichert. Der Server antwortet nicht, oder er kann die Datei nicht schreiben.',
  },
  toasts: { deleted: 'Gelöscht' },
}

export type DiaryTexts = typeof de

export const TEXTS: Record<Language, DiaryTexts> = {
  de,
  en: {
    title: 'Food tolerance diary',
    sub: 'What you eat, how you feel afterwards, and which patterns this shows. The diary is stored in a file on this computer.',
    areas: 'Sections',
    tabs: { eintragen: 'Add', verlauf: 'History', auswertung: 'Analysis', anleitung: 'Guide', daten: 'Data' },
    entryKind: 'Type of entry',
    modes: { meal: 'Meal', day: 'Day (bowel movement, sleep, stress)' },
    history: 'History',
    analysis: 'Analysis',
    analysisIntro:
      'Compares meals with and without a feature. Stomach = fullness, pressure, heartburn. Bowel = bloating, wind, cramps. The strongest symptom of each counts, from 0 to 3.',
    loadFailed: 'The diary file on this computer could not be read. Start the app with',
    or: 'or',
    loadFailedEnd: ' so that it can save on this computer.',
    retry: 'Try again',
    reload: 'Reload',
    loading: 'Loading the diary …',
    problems: {
      conflict: 'The diary file was changed outside this window. Reload, then import again.',
      write: 'The change was not saved. The server does not answer, or it cannot write the file.',
    },
    toasts: { deleted: 'Deleted' },
  },
}
