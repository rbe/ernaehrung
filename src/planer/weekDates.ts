// Week dates for the pages. A date is a key 'YYYY-MM-DD'. All arithmetic is in UTC, so that a key never
// moves by the time zone of the viewer. Only todayKey reads the local calendar.
import type { Language } from '../language'

const DAYS_OF_WEEK = 7

const LOCALES: Record<Language, string> = { de: 'de-DE', en: 'en-GB' }

const DAY_LABELS: Record<Language, string[]> = {
  de: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'],
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
}

function utcTime(key: string, addDays = 0): number {
  const [year, month, day] = key.split('-').map(Number)
  return Date.UTC(year, month - 1, day + addDays)
}

export function shiftDays(key: string, days: number): string {
  return new Date(utcTime(key, days)).toISOString().slice(0, 10)
}

function weekdayIndex(key: string): number {
  return (new Date(utcTime(key)).getUTCDay() + 6) % 7
}

/** Today as the local calendar date of the person, never the UTC one. */
export function todayKey(now = new Date()): string {
  const two = (value: number) => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
}

export function isoWeekStart(key: string): string {
  return shiftDays(key, -weekdayIndex(key))
}

export function shiftWeek(weekStart: string, weeks: number): string {
  return shiftDays(weekStart, weeks * DAYS_OF_WEEK)
}

export function weekDays(weekStart: string): string[] {
  return Array.from({ length: DAYS_OF_WEEK }, (_, index) => shiftDays(weekStart, index))
}

/** The head of a day column: 'Mo 21.' or 'Mon 21'. */
export function dayHeading(key: string, language: Language): string {
  const day = `${DAY_LABELS[language][weekdayIndex(key)]} ${key.slice(8)}`
  return language === 'de' ? `${day}.` : day
}

/** '2026-12-25' as '25.12.2026' or '25/12/2026'. */
export function formatDate(key: string, language: Language): string {
  const format = new Intl.DateTimeFormat(LOCALES[language], {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  })
  return format.format(utcTime(key))
}

export function weekRangeLabel(weekStart: string, language: Language): string {
  const format = new Intl.DateTimeFormat(LOCALES[language], { day: '2-digit', month: 'short', timeZone: 'UTC' })
  return `${format.format(utcTime(weekStart))} – ${format.format(utcTime(weekStart, 6))}`
}
