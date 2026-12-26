// id: ADR-2026-12-25-qth
import { describe, expect, it } from 'vitest'
import { DayPage, DiaryPage, SetupPage } from '../ui'
import { standaloneRoute } from './standalone'

describe('own application', () => {
  it('picks the page by the path and marks its place in the bar', () => {
    expect(standaloneRoute('/tag')).toEqual({
      Page: DayPage,
      currentId: 'ernaehrung-woche',
      title: 'Wochenplan · Ernährung',
    })
    expect(standaloneRoute('/rezept').currentId).toBe('ernaehrung-rezepte')
    expect(standaloneRoute('/vorschlaege').currentId).toBe('ernaehrung-rezepte')
    expect(standaloneRoute('/einrichtung')).toEqual({
      Page: SetupPage,
      currentId: undefined,
      title: 'Einrichtung · Ernährung',
    })
  })

  it('shows the diary at the root and for an unknown path', () => {
    for (const path of ['/', '/gibt-es-nicht']) {
      expect(standaloneRoute(path)).toEqual({
        Page: DiaryPage,
        currentId: 'ernaehrung-tagebuch',
        title: 'Verträglichkeitstagebuch',
      })
    }
  })
})
