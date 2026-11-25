// id: ADR-0004
import { describe, expect, it } from 'vitest'
import { analyse, blankMeal, features, normalizeDiary, onsetCounts, scores, type Eintrag } from './model'

function meal(partial: Partial<Eintrag>): Eintrag {
  return { ...blankMeal(new Date(2026, 9, 4, 12, 30)), id: Math.random().toString(36), ...partial }
}

const none = { voelle: 0, sodbrennen: 0, blaehbauch: 0, winde: 0, schmerz: 0 }

describe('scores', () => {
  it('is null until a symptom is rated and takes the strongest per group', () => {
    expect(scores(meal({}))).toBeNull()
    expect(scores(meal({ sym: { ...none, voelle: 2, sodbrennen: 1, winde: 3 } }))).toEqual({ magen: 2, darm: 3 })
    expect(
      scores(meal({ sym: { voelle: null, sodbrennen: null, blaehbauch: 1, winde: null, schmerz: null } })),
    ).toEqual({ magen: 0, darm: 1 })
  })
})

describe('features', () => {
  it('flags fructan combinations and breakfast time windows', () => {
    const f = features(meal({ mahlzeit: 'Frühstück', zeit: '06:45', marker: ['zwiebel', 'lauch', 'reis'] }))
    expect(f).toContainEqual(['Kombination', '2 oder mehr Fructan-Quellen'])
    expect(f).toContainEqual(['Frühstückszeit', 'vor 7 Uhr'])
    expect(f).toContainEqual(['Zutat', 'Lauch'])
  })
})

describe('analyse', () => {
  it('marks a feature only with enough meals and a clear difference', () => {
    const entries = [
      ...[1, 2, 3].map(() => meal({ marker: ['lauch'], sym: { ...none, winde: 3 } })),
      ...[1, 2, 3].map(() => meal({ marker: ['reis'], sym: { ...none } })),
    ]
    const rows = analyse(entries)
    const lauch = rows.find((r) => r.label === 'Lauch')!
    expect(lauch.n).toBe(3)
    expect(lauch.darmMit).toBe(3)
    expect(lauch.darmOhne).toBe(0)
    expect(lauch.darmAuffaellig).toBe(true)
    expect(lauch.magenAuffaellig).toBe(false)
    expect(rows[0].label).toBe('Lauch')
    expect(rows.find((r) => r.label === 'Reis')!.auffaellig).toBe(false)
  })

  it('ignores unrated meals and features every rated meal shares', () => {
    const entries = [meal({ marker: ['lauch'] }), meal({ mahlzeit: 'Mittag', sym: { ...none, voelle: 1 } })]
    expect(analyse(entries).find((r) => r.label === 'Mittag')).toBeUndefined()
  })
})

describe('onsetCounts', () => {
  it('counts symptomatic meals per window', () => {
    const counts = onsetCounts([
      meal({ sym: { ...none, winde: 2 }, beginn: '2 – 6 h' }),
      meal({ sym: { ...none, voelle: 1 } }),
      meal({ sym: { ...none }, beginn: 'unter 30 min' }),
    ])
    expect(counts).toContainEqual(['2 – 6 h', 1])
    expect(counts).toContainEqual(['unter 30 min', 0])
    expect(counts).toContainEqual(['nicht angegeben', 1])
  })
})

describe('normalizeDiary', () => {
  it('drops entries without a valid date and fills missing fields', () => {
    const d = normalizeDiary({
      eintraege: [
        { id: 'a', datum: '2026-10-04', essen: 'Reis', sym: { winde: '2' } },
        { id: 'b', datum: 'gestern' },
        7,
      ],
      tage: { '2026-10-04': { stuhl: '4', anzahl: '2' }, kaputt: {} },
    })
    expect(d.eintraege).toHaveLength(1)
    expect(d.eintraege[0].sym.winde).toBe(2)
    expect(d.eintraege[0].marker).toEqual([])
    expect(d.tage['2026-10-04'].anzahl).toBe(2)
    expect(Object.keys(d.tage)).toEqual(['2026-10-04'])
  })
})
