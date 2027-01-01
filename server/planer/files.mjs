import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { schemaErrors } from '../../shared/validate.mjs'
import { PlannerError } from './errors.mjs'

// The files of the planner (docs/adr/ADR-2026-12-25-qth.md, rules 1 and 2).

export const LISTS = {
  persons: { name: 'persons.json', schema: 'Person' },
  profiles: { name: 'profiles.json', schema: 'FoodProfile' },
  words: { name: 'words.json', schema: 'OwnWord' },
  flats: { name: 'flats.json', schema: 'Flat' },
  trips: { name: 'trips.json', schema: 'Trip' },
  recipes: {
    name: 'recipes.json',
    schema: 'Recipe',
    computed: { compatibleProfileIds: [], incompatibleProfileIds: [] },
  },
}
export const MONTHS = {
  presence: { prefix: 'presence_', schema: 'Presence' },
  mealplan: { prefix: 'mealplan_', schema: 'MealPlan' },
}
const ONBOARDING = { name: 'onboarding.json', schema: 'Onboarding' }
const ONBOARDING_START = { currentStep: 'persons', status: 'pending' }

/** A file that exists and is not what the planner wrote. The message names the file and never its content. */
export class UnreadableFileError extends PlannerError {
  constructor(name, reason) {
    super(
      500,
      `Die Datei ${name} ist beschädigt (${reason}) und wurde nicht verändert. Bitte reparieren oder aus einer Sicherung wiederherstellen.`,
    )
    this.name = 'UnreadableFileError'
  }
}

/** A write that the planner refuses, because the next read would refuse the file. */
export class MisfitError extends Error {
  constructor(name) {
    super(`refused to write a misfit into ${name}`)
    this.name = 'MisfitError'
  }
}

/** Returns the planner folder beside the diary file. */
export function plannerFolder(diaryFile) {
  return path.join(path.dirname(diaryFile), 'planer')
}

function isPlainObject(value) {
  return value != null && typeof value === 'object' && !Array.isArray(value)
}

function fits(kind, record) {
  return isPlainObject(record) && !schemaErrors(kind.schema, { ...record, ...kind.computed })
}

function readJson(file, name) {
  let text
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch (error) {
    if (error.code === 'ENOENT') return undefined
    throw error
  }
  try {
    return JSON.parse(text)
  } catch {
    throw new UnreadableFileError(name, 'kein gültiges JSON')
  }
}

// A write never leaves a half file, and never makes a file that the next read refuses.
function writeAtomically(file, value) {
  const folder = path.dirname(file)
  fs.mkdirSync(folder, { recursive: true, mode: 0o700 })
  fs.chmodSync(folder, 0o700)
  const temporary = path.join(folder, `.${path.basename(file)}.tmp-${randomBytes(6).toString('hex')}`)
  try {
    fs.writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`, { encoding: 'utf8', mode: 0o600, flag: 'wx' })
    fs.chmodSync(temporary, 0o600)
    fs.renameSync(temporary, file)
  } finally {
    fs.rmSync(temporary, { force: true })
  }
}

export function createPlannerFiles(dir) {
  const fileOf = (name) => path.join(dir, name)
  const monthName = (kind, month) => `${MONTHS[kind].prefix}${month}.json`

  const readRecords = (name, kind) => {
    const value = readJson(fileOf(name), name)
    if (value === undefined) return []
    if (!Array.isArray(value) || !value.every((record) => fits(kind, record))) {
      throw new UnreadableFileError(name, 'unerwarteter Inhalt')
    }
    return value
  }
  const writeRecords = (name, kind, records) => {
    if (!records.every((record) => fits(kind, record))) throw new MisfitError(name)
    writeAtomically(fileOf(name), records)
  }

  return {
    dir,
    exists: (list) => fs.existsSync(fileOf(LISTS[list].name)),
    readList: (list) => readRecords(LISTS[list].name, LISTS[list]),
    writeList: (list, records) => writeRecords(LISTS[list].name, LISTS[list], records),
    readMonth: (kind, month) => readRecords(monthName(kind, month), MONTHS[kind]),
    writeMonth: (kind, month, records) => writeRecords(monthName(kind, month), MONTHS[kind], records),
    listMonths(kind) {
      const pattern = new RegExp(`^${MONTHS[kind].prefix}(\\d{4}-(?:0[1-9]|1[0-2]))\\.json$`)
      let names
      try {
        names = fs.readdirSync(dir)
      } catch (error) {
        if (error.code === 'ENOENT') return []
        throw error
      }
      return names.flatMap((name) => pattern.exec(name)?.[1] ?? []).sort()
    },
    readOnboarding() {
      const value = readJson(fileOf(ONBOARDING.name), ONBOARDING.name)
      if (value === undefined) return { ...ONBOARDING_START }
      const merged = isPlainObject(value) ? { ...ONBOARDING_START, ...value } : value
      if (!fits(ONBOARDING, merged)) throw new UnreadableFileError(ONBOARDING.name, 'unerwarteter Inhalt')
      return merged
    },
    writeOnboarding: (state) => writeAtomically(fileOf(ONBOARDING.name), state),
  }
}
