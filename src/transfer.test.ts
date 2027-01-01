// id: ADR-0005
import { describe, expect, it } from 'vitest'
import { blankDay, blankMeal, type Eintrag, type Tagebuch } from './model'
import { CSV_HEAD, fromCsv, fromJson, mergeDiaries, parseCsvRows, splitKnown, toCsv, toJson } from './transfer'

function meal(partial: Partial<Eintrag>): Eintrag {
  return { ...blankMeal(new Date(2026, 9, 4, 12, 0)), id: 'm1', ...partial }
}

const diary: Tagebuch = {
  eintraege: [
    meal({
      zeit: '12:30',
      mahlzeit: 'Mittag',
      essen: 'Reis, Karotten; "Lauch"\nmit Ketchup',
      zubereitung: ['gekocht, gegart'],
      marker: ['reis', 'lauch', 'weissbrot', 'mischbrot'],
      sym: { voelle: 2, sodbrennen: 0, blaehbauch: 3, winde: 3, schmerz: null },
      beginn: '2 – 6 h',
    }),
  ],
  tage: {
    '2026-10-04': { ...blankDay('2026-10-04'), stuhl: '4', anzahl: 2, schlaf: 'gut', stress: '1', notiz: 'Sonntag' },
  },
}

describe('csv', () => {
  it('reads quoted cells with delimiters and line breaks', () => {
    expect(parseCsvRows('a;"b;c";"d ""e""\nf"\r\n1;2;3\n')).toEqual([
      ['a', 'b;c', 'd "e"\nf'],
      ['1', '2', '3'],
    ])
  })

  it('splits lists whose labels contain commas', () => {
    expect(
      splitKnown('Reis, Toast, Weißbrot, Misch-, Roggenbrot, Gummibärchen', [
        'Reis',
        'Toast, Weißbrot',
        'Misch-, Roggenbrot',
      ]),
    ).toEqual({
      found: ['Reis', 'Toast, Weißbrot', 'Misch-, Roggenbrot'],
      unknown: ['Gummibärchen'],
    })
  })

  it('round-trips meals and day data through the artifact CSV format', () => {
    const csv = toCsv(diary)
    expect(csv.startsWith('﻿')).toBe(true)
    expect(parseCsvRows(csv)[0]).toEqual(CSV_HEAD)
    const back = fromCsv(csv)
    expect(back.skipped).toBe(0)
    expect(back.unknownLabels).toEqual([])
    const e = back.diary.eintraege[0]
    expect(e.essen).toBe(diary.eintraege[0].essen)
    expect(e.marker).toEqual(['reis', 'lauch', 'weissbrot', 'mischbrot'])
    expect(e.zubereitung).toEqual(['gekocht, gegart'])
    expect(e.sym).toEqual(diary.eintraege[0].sym)
    expect(back.diary.tage['2026-10-04']).toMatchObject({
      stuhl: '4',
      anzahl: 2,
      schlaf: 'gut',
      stress: '1',
      notiz: 'Sonntag',
    })
  })

  it('rejects files without the diary columns', () => {
    expect(() => fromCsv('a;b\n1;2')).toThrow(/Datum/)
  })
})

describe('json', () => {
  // id: ADR-0010
  it('has a marker without the name of the program and reads a file with the former marker', () => {
    const saved = toJson(diary)
    expect(JSON.parse(saved).format).toBe('tagebuch')
    const former = saved.replace('"format": "tagebuch"', '"format": "ernaehrung-tagebuch"')
    expect(former).toContain('ernaehrung-tagebuch')
    expect(fromJson(former).diary).toEqual(diary)
  })

  it('round-trips the whole diary and accepts the API shape', () => {
    expect(fromJson(toJson(diary)).diary).toEqual(diary)
    expect(fromJson(JSON.stringify({ data: diary })).diary.eintraege).toHaveLength(1)
    expect(() => fromJson('{"x":1}')).toThrow(/eintraege/)
  })
})

describe('mergeDiaries', () => {
  it('skips meals that are already there and only fills empty day fields', () => {
    const incoming = fromCsv(toCsv(diary)).diary
    incoming.tage['2026-10-04'] = { ...incoming.tage['2026-10-04'], schlaf: 'schlecht', bewegung: 'Spaziergang' }
    const result = mergeDiaries(diary, incoming)
    expect(result.added).toBe(0)
    expect(result.duplicates).toBe(1)
    expect(result.days).toBe(1)
    expect(result.diary.tage['2026-10-04'].schlaf).toBe('gut')
    expect(result.diary.tage['2026-10-04'].bewegung).toBe('Spaziergang')

    const fresh = mergeDiaries({ eintraege: [], tage: {} }, incoming)
    expect(fresh.added).toBe(1)
  })
})
