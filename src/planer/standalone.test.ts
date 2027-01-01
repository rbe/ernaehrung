// id: ADR-2026-12-25-qth
import { describe, expect, it } from 'vitest'
import { DayPage, DiaryPage, SetupPage } from '../ui'
import { standaloneRoute } from './standalone'

describe('own application', () => {
  it('picks the page by the path and marks its place in the bar', () => {
    expect(standaloneRoute('/tag', 'de')).toEqual({
      Page: DayPage,
      currentId: 'foodie-woche',
      title: 'Wochenplan · Foodie',
    })
    expect(standaloneRoute('/rezept', 'de').currentId).toBe('foodie-rezepte')
    expect(standaloneRoute('/vorschlaege', 'de').currentId).toBe('foodie-rezepte')
    expect(standaloneRoute('/einrichtung', 'de')).toEqual({
      Page: SetupPage,
      currentId: undefined,
      title: 'Einrichtung · Foodie',
    })
  })

  it('shows the diary at the root and for an unknown path', () => {
    for (const path of ['/', '/gibt-es-nicht']) {
      expect(standaloneRoute(path, 'de')).toEqual({
        Page: DiaryPage,
        currentId: 'foodie-tagebuch',
        title: 'Verträglichkeitstagebuch',
      })
    }
  })

  it('gives the title in the language', () => {
    expect(standaloneRoute('/', 'en').title).toBe('Food tolerance diary')
    expect(standaloneRoute('/tag', 'en').title).toBe('Week plan · Foodie')
    expect(standaloneRoute('/einrichtung', 'en').title).toBe('Setup · Foodie')
  })
})
