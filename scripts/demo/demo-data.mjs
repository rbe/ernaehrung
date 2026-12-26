import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { plannerFolder } from '../../server/planer/files.mjs'
import { SUBSYSTEM_NAME, subsystemDiaryFile } from '../../server/subsystem.mjs'
import { createStore } from '../../server/tagebuch-api.mjs'
import { prepareDemoFolder, runDemoData } from './demo-folder.mjs'
import { demoDiary, DIARY_DAYS, olderMealsCsv } from './diary.mjs'
import { writeDemoPlanner } from './planner.mjs'

/** Writes the invented diary and food planner of `today`, and a CSV file to import, into the folder `demo`. */
export function writeDemoData(demo, today) {
  const { dataFolder, toImport } = prepareDemoFolder(demo, SUBSYSTEM_NAME)
  const diaryFile = subsystemDiaryFile(dataFolder)
  createStore(diaryFile).write(demoDiary(today))
  writeDemoPlanner(plannerFolder(diaryFile), today)
  fs.writeFileSync(path.join(toImport, 'aeltere-mahlzeiten.csv'), olderMealsCsv(today))
  return `ernaehrung has a diary of ${DIARY_DAYS} days, a food planner for two persons, and a CSV file to import.`
}

const localToday = () => new Date().toLocaleDateString('sv-SE')

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runDemoData((demo) => writeDemoData(demo, localToday()), process.argv[2])
}
