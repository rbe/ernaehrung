import type { Language } from './language'

/** Why a file cannot be imported. */
export type ImportProblem = 'empty' | 'columns' | 'json' | 'list'

export const TEXTS: Record<Language, Record<ImportProblem, string>> = {
  de: {
    empty: 'Die Datei ist leer.',
    columns: 'Die Spalten „Datum“ und „Essen“ fehlen. Ist das ein Export des Tagebuchs?',
    json: 'Die Datei ist kein gültiges JSON.',
    list: 'In der Datei fehlt die Liste „eintraege“.',
  },
  en: {
    empty: 'The file is empty.',
    columns: 'The columns “Datum” and “Essen” are missing. Is this an export of the diary?',
    json: 'The file is not valid JSON.',
    list: 'The list “eintraege” is missing in the file.',
  },
}
