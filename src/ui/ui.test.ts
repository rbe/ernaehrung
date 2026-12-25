// id: ADR-0010
// id: ADR-2026-12-25-qth
import { afterEach, describe, expect, it, vi } from 'vitest'
import { diaryUrl, loadDiary, saveDiary } from '../api'
import {
  DayPage,
  DiaryPage,
  ernaehrungUi,
  FlatsPage,
  navGroup,
  PersonsPage,
  ProfilesPage,
  RecipePage,
  RecipesPage,
  routes,
  SetupPage,
  ShoppingPage,
  SuggestPage,
  WeekPage,
} from './index'

describe('UI package of the diary', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('exports the diary and the planner pages as routes and one group for the sidebar', () => {
    expect(routes).toEqual([
      { path: '', Page: DiaryPage },
      { path: 'woche', Page: WeekPage },
      { path: 'tag', Page: DayPage },
      { path: 'einkauf', Page: ShoppingPage },
      { path: 'rezepte', Page: RecipesPage },
      { path: 'rezept', Page: RecipePage },
      { path: 'vorschlaege', Page: SuggestPage },
      { path: 'profile', Page: ProfilesPage },
      { path: 'wohnungen', Page: FlatsPage },
      { path: 'personen', Page: PersonsPage },
      { path: 'einrichtung', Page: SetupPage },
    ])
    expect(navGroup).toEqual({
      id: 'ernaehrung',
      title: 'Ernährung',
      items: [
        { id: 'ernaehrung-tagebuch', label: 'Tagebuch', href: '' },
        { id: 'ernaehrung-woche', label: 'Wochenplan', href: 'woche' },
        { id: 'ernaehrung-einkauf', label: 'Einkaufsliste', href: 'einkauf' },
        { id: 'ernaehrung-rezepte', label: 'Rezepte', href: 'rezepte' },
        { id: 'ernaehrung-profile', label: 'Profile', href: 'profile' },
        { id: 'ernaehrung-wohnungen', label: 'Wohnungen', href: 'wohnungen' },
        { id: 'ernaehrung-personen', label: 'Personen', href: 'personen' },
      ],
    })
    expect(ernaehrungUi).toEqual({ navGroup, routes })
  })

  it('calls the API under apiBase and never at a fixed origin', async () => {
    expect(diaryUrl('')).toBe('/api/tagebuch')
    expect(diaryUrl('/api/subsystems/ernaehrung/')).toBe('/api/subsystems/ernaehrung/api/tagebuch')
    const fetchMock = vi.fn<(input: string) => Promise<Response>>(
      async () =>
        new Response(
          JSON.stringify({
            path: '/data/tagebuch.json',
            revision: '0123456789abcdef',
            data: { eintraege: [], tage: {} },
          }),
        ),
    )
    vi.stubGlobal('fetch', fetchMock)
    await loadDiary('/api/subsystems/ernaehrung')
    await saveDiary('/api/subsystems/ernaehrung', { eintraege: [], tage: {} }, '0123456789abcdef')
    expect(fetchMock.mock.calls.map((call) => call[0])).toEqual([
      '/api/subsystems/ernaehrung/api/tagebuch',
      '/api/subsystems/ernaehrung/api/tagebuch',
    ])
  })
})
