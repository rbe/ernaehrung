// id: ADR-0010
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { analyse, LABEL, normalizeDiary, OPTS, scores } from '../../src/model'
import { fromCsv } from '../../src/transfer'
import { writeDemoData } from './demo-data.mjs'
import { DEMO_MARKER_FILE, NotADemoFolderError } from './demo-folder.mjs'
import { DIARY_DAYS } from './diary.mjs'

const TODAY = '2026-03-02'
let demo
const diaryFile = () => path.join(demo, 'orgme', 'ernaehrung', 'tagebuch.json')
const stored = () => JSON.parse(fs.readFileSync(diaryFile(), 'utf8'))

beforeEach(() => {
  demo = fs.mkdtempSync(path.join(os.tmpdir(), 'ernaehrung-demo-'))
  writeDemoData(demo, TODAY)
})

afterEach(() => fs.rmSync(demo, { recursive: true, force: true }))

describe('the demo diary', () => {
  it('covers six weeks up to today, and the page changes no field', () => {
    const { eintraege, tage } = stored()
    expect(new Set(eintraege.map((entry) => entry.datum)).size).toBe(DIARY_DAYS)
    expect(eintraege.map((entry) => entry.datum).sort()[0]).toBe('2026-01-20')
    expect(normalizeDiary({ eintraege, tage })).toEqual({ eintraege, tage })
  })

  it('uses only values that the form offers', () => {
    for (const entry of stored().eintraege) {
      for (const marker of entry.marker) expect(LABEL).toHaveProperty(marker)
      for (const field of ['mahlzeit', 'ort', 'portion', 'tempo']) expect(OPTS[field]).toContain(entry[field])
      for (const field of ['beginn', 'backHerkunft', 'backTeig']) expect(['', ...OPTS[field]]).toContain(entry[field])
      for (const value of entry.zubereitung) expect(OPTS.zubereitung).toContain(value)
    }
  })

  it('has one meal without a rating', () => {
    const open = stored().eintraege.filter((entry) => scores(entry) == null)
    expect(open.map((entry) => entry.datum)).toEqual([TODAY])
  })

  it('shows onion for the bowel and hurry for the stomach in the analysis', () => {
    const rows = Object.fromEntries(analyse(stored().eintraege).map((row) => [row.label, row]))
    expect(rows.Zwiebel).toMatchObject({ darmAuffaellig: true, magenAuffaellig: false })
    expect(rows.hastig).toMatchObject({ magenAuffaellig: true, darmAuffaellig: false })
    expect(rows.Reis.auffaellig).toBe(false)
  })
})

describe('the CSV file to import', () => {
  it('has three meals, one row to skip, and one unknown marker', () => {
    const csv = fs.readFileSync(path.join(demo, 'to-import', 'ernaehrung', 'aeltere-mahlzeiten.csv'), 'utf8')
    const { diary, skipped, unknownLabels } = fromCsv(csv)
    expect(diary.eintraege).toHaveLength(3)
    expect(skipped).toBe(1)
    expect(unknownLabels).toEqual(['Maniok'])
  })
})

describe('the demo folder', () => {
  it('loses the changes of the diary and keeps the files of other programs', () => {
    const journal = path.join(demo, 'orgme', 'journal.md')
    fs.writeFileSync(journal, 'OrgMe')
    fs.writeFileSync(diaryFile(), '')
    writeDemoData(demo, TODAY)
    expect(stored().eintraege.length).toBeGreaterThan(100)
    expect(fs.existsSync(journal)).toBe(true)
  })

  it('stays unchanged when it has files and no marker', () => {
    fs.rmSync(path.join(demo, DEMO_MARKER_FILE))
    fs.writeFileSync(diaryFile(), 'mine')
    expect(() => writeDemoData(demo, TODAY)).toThrow(NotADemoFolderError)
    expect(fs.readFileSync(diaryFile(), 'utf8')).toBe('mine')
  })
})
