// id: ADR-0010
import { afterEach, describe, expect, it, vi } from 'vitest'
import { diaryUrl, loadDiary, saveDiary } from '../api'
import { DiaryPage, ernaehrungUi, navGroup, routes } from './index'

describe('UI package of the diary', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('exports the diary as its one route and one group for the sidebar', () => {
    expect(routes).toEqual([{ path: '', Page: DiaryPage }])
    expect(navGroup).toEqual({
      id: 'ernaehrung',
      title: 'Ernährung',
      items: [{ id: 'ernaehrung-tagebuch', label: 'Tagebuch', href: '' }],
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
