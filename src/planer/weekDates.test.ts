// id: ADR-2026-12-25-qth
import { afterEach, describe, expect, it, vi } from 'vitest'
import { dayHeading, formatDate, isoWeekStart, shiftWeek, todayKey, weekDays, weekRangeLabel } from './weekDates'

describe('week dates', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('labels the week with its own days in a time zone west of UTC', () => {
    vi.stubEnv('TZ', 'America/New_York')
    expect(weekRangeLabel('2026-03-02', 'de')).toBe('02. März – 08. März')
    expect(formatDate('2026-03-02', 'de')).toBe('02.03.2026')
  })

  it('writes days and dates in English', () => {
    expect(weekRangeLabel('2026-03-02', 'en')).toBe('02 Mar – 08 Mar')
    expect(formatDate('2026-03-02', 'en')).toBe('02/03/2026')
    expect(dayHeading('2026-03-02', 'en')).toBe('Mon 02')
    expect(dayHeading('2026-03-02', 'de')).toBe('Mo 02.')
  })

  it('starts a week on Monday and crosses a year', () => {
    expect(isoWeekStart('2027-01-03')).toBe('2026-12-28')
    expect(shiftWeek('2026-12-28', 1)).toBe('2027-01-04')
    expect(weekDays('2026-12-28')[6]).toBe('2027-01-03')
  })

  it('takes today from the local calendar, not from UTC', () => {
    vi.stubEnv('TZ', 'Europe/Berlin')
    expect(todayKey(new Date('2026-12-24T23:30:00Z'))).toBe('2026-12-25')
  })
})
