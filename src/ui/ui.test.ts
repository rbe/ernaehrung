// id: ADR-0010
// id: ADR-2026-12-25-qth
import { afterEach, describe, expect, it, vi } from 'vitest'
import { diaryUrl, loadDiary, saveDiary } from '../api'
import {
  DayPage,
  DiaryPage,
  foodieUi,
  FlatsPage,
  FridgePage,
  navGroup,
  navGroups,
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
      { path: 'kuehlschrank', Page: FridgePage },
      { path: 'rezepte', Page: RecipesPage },
      { path: 'rezept', Page: RecipePage },
      { path: 'vorschlaege', Page: SuggestPage },
      { path: 'profile', Page: ProfilesPage },
      { path: 'wohnungen', Page: FlatsPage },
      { path: 'personen', Page: PersonsPage },
      { path: 'einrichtung', Page: SetupPage },
    ])
    expect(navGroup).toEqual({
      id: 'foodie',
      title: 'Foodie',
      items: [
        { id: 'foodie-tagebuch', label: 'Tagebuch', href: '' },
        { id: 'foodie-tag', label: 'Tag planen', href: 'tag' },
        { id: 'foodie-woche', label: 'Wochenplan', href: 'woche' },
        { id: 'foodie-einkauf', label: 'Einkaufsliste', href: 'einkauf' },
        { id: 'foodie-kuehlschrank', label: 'Kühlschrank', href: 'kuehlschrank' },
        { id: 'foodie-rezepte', label: 'Rezepte', href: 'rezepte' },
        { id: 'foodie-profile', label: 'Profile', href: 'profile' },
        { id: 'foodie-wohnungen', label: 'Wohnungen', href: 'wohnungen' },
        { id: 'foodie-personen', label: 'Personen', href: 'personen' },
      ],
    })
    expect(foodieUi).toEqual({ navGroup, navGroups, routes })
  })

  it('has an English group with the same ids and places', () => {
    const places = ({ items }: typeof navGroup) => items.map(({ id, href }) => ({ id, href }))
    expect(navGroups.de).toEqual(navGroup)
    expect(places(navGroups.en)).toEqual(places(navGroup))
    expect(navGroups.en.title).toBe('Foodie')
    expect(navGroups.en.items.map((item) => item.label)).toEqual([
      'Diary',
      'Plan a day',
      'Week plan',
      'Shopping list',
      'Fridge',
      'Recipes',
      'Profiles',
      'Flats',
      'People',
    ])
  })

  it('calls the API under apiBase and never at a fixed origin', async () => {
    expect(diaryUrl('')).toBe('/api/tagebuch')
    expect(diaryUrl('/api/subsystems/foodie/')).toBe('/api/subsystems/foodie/api/tagebuch')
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
    await loadDiary('/api/subsystems/foodie')
    await saveDiary('/api/subsystems/foodie', { eintraege: [], tage: {} }, '0123456789abcdef')
    expect(fetchMock.mock.calls.map((call) => call[0])).toEqual([
      '/api/subsystems/foodie/api/tagebuch',
      '/api/subsystems/foodie/api/tagebuch',
    ])
  })
})
