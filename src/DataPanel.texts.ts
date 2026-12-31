import type { Language } from './language'

const de = {
  storage: 'Speicherort',
  storedAt: 'Das Tagebuch liegt in',
  onThisComputer: 'auf diesem Rechner.',
  gitHint: 'Git ignoriert den Ordner data. Im Repository liegt nur das Programm.',
  exportHeading: 'Exportieren',
  exportHint: 'CSV öffnet sich in Excel oder Numbers. JSON enthält alles und eignet sich zur Sicherung.',
  saveCsv: 'Als CSV speichern',
  saveJson: 'Als JSON speichern',
  importHeading: 'Importieren',
  importHint:
    'Nimmt den CSV-Export aus dem Claude-Artefakt oder eine JSON-Sicherung dieser App. Mahlzeiten, die schon da sind, werden übersprungen. Nichts wird gelöscht.',
  chooseFile: 'Datei wählen',
  nothingNew: (duplicates: number) => `Nichts Neues: ${duplicates} Mahlzeiten sind schon im Tagebuch.`,
  added: (count: number) => `${count} Mahlzeiten übernommen`,
  days: (count: number) => `${count} Tage ergänzt`,
  duplicates: (count: number) => `${count} schon vorhanden`,
  skipped: (count: number) => `${count} Zeilen ohne gültiges Datum übersprungen`,
  unknown: (labels: string) => `unbekannte Angaben ignoriert: ${labels}`,
  refused: 'Übernehmen hat nicht geklappt. Das Tagebuch ist unverändert.',
  unreadable: 'Die Datei ließ sich nicht lesen.',
}

export type DataTexts = typeof de

export const TEXTS: Record<Language, DataTexts> = {
  de,
  en: {
    storage: 'Where it is stored',
    storedAt: 'The diary is in',
    onThisComputer: 'on this computer.',
    gitHint: 'Git ignores the folder data. The repository holds only the program.',
    exportHeading: 'Export',
    exportHint: 'CSV opens in Excel or Numbers. JSON holds everything and is good as a backup.',
    saveCsv: 'Save as CSV',
    saveJson: 'Save as JSON',
    importHeading: 'Import',
    importHint:
      'Takes the CSV export of the Claude artifact or a JSON backup of this app. Meals that are already there are skipped. Nothing is deleted.',
    chooseFile: 'Choose file',
    nothingNew: (duplicates) => `Nothing new: ${duplicates} meals are already in the diary.`,
    added: (count) => `${count} meals imported`,
    days: (count) => `${count} days added to`,
    duplicates: (count) => `${count} already there`,
    skipped: (count) => `${count} rows without a valid date skipped`,
    unknown: (labels) => `unknown values ignored: ${labels}`,
    refused: 'The import did not work. The diary has not changed.',
    unreadable: 'The file could not be read.',
  },
}
