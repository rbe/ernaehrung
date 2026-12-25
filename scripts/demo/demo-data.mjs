import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { SUBSYSTEM_NAME, subsystemDiaryFile } from '../../server/subsystem.mjs'
import { createStore } from '../../server/tagebuch-api.mjs'
import { prepareDemoFolder, runDemoData } from './demo-folder.mjs'
import { demoDiary, DIARY_DAYS, olderMealsCsv } from './diary.mjs'

/** Writes the invented diary up to `today` and a CSV file to import into the folder `demo`. */
export function writeDemoData(demo, today) {
  const { dataFolder, toImport } = prepareDemoFolder(demo, SUBSYSTEM_NAME)
  createStore(subsystemDiaryFile(dataFolder)).write(demoDiary(today))
  fs.writeFileSync(path.join(toImport, 'aeltere-mahlzeiten.csv'), olderMealsCsv(today))
  return `ernaehrung has a diary of ${DIARY_DAYS} days and a CSV file to import.`
}

const localToday = () => new Date().toLocaleDateString('sv-SE')

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runDemoData((demo) => writeDemoData(demo, localToday()), process.argv[2])
}
