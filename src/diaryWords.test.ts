// id: ADR-0010
import { describe, expect, it } from 'vitest'
import { blankMeal, features, MARKER_GROUPS, onsetCounts, OPTS, SYM } from '../shared/diary.mjs'
import { diaryWord, hasDiaryWord } from './diaryWords'

/** A number is the same in both languages. */
const needsWord = (value: string) => !/^\d$/.test(value)
const missing = (values: string[]) => values.filter(needsWord).filter((value) => !hasDiaryWord(value))

describe('words of the diary', () => {
  it('has an English word for each option, marker, marker group, and symptom', () => {
    expect(missing(Object.values(OPTS).flat())).toEqual([])
    expect(missing(MARKER_GROUPS.flatMap((group) => [group.name, ...group.items.map(([, label]) => label)]))).toEqual(
      [],
    )
    expect(missing(SYM.map(([, label]) => label))).toEqual([])
  })

  it('has an English word for each feature name and value of the analysis', () => {
    const meals = ['06:00', '08:00', '10:00'].map((zeit) => ({
      ...blankMeal(),
      zeit,
      mahlzeit: 'Frühstück',
      ort: 'Hotel',
      portion: 'klein',
      tempo: 'hastig',
      zubereitung: ['roh'],
      marker: ['zwiebel', 'lauch'],
      backHerkunft: 'Bäcker',
      backTeig: 'weiß nicht',
    }))
    expect(missing(meals.flatMap(features).flat())).toEqual([])
    const unknownOnset = { ...meals[0], sym: { ...meals[0].sym, winde: 2 } }
    expect(missing(onsetCounts([unknownOnset]).map(([label]) => label))).toEqual([])
  })

  it('translates only for English and keeps an unknown value', () => {
    expect(diaryWord('Frühstück', 'en')).toBe('Breakfast')
    expect(diaryWord('Frühstück', 'de')).toBe('Frühstück')
    expect(diaryWord('Kantine', 'en')).toBe('Kantine')
    expect(diaryWord('toString', 'en')).toBe('toString')
  })
})
