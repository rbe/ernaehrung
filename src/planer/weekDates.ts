// Week dates for the pages. A date is a key 'YYYY-MM-DD'. All arithmetic is in UTC, so that a key never
// moves by the time zone of the viewer. Only todayKey reads the local calendar.

const DAY_LABELS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

function utcTime(key: string, addDays = 0): number {
  const [year, month, day] = key.split('-').map(Number)
  return Date.UTC(year, month - 1, day + addDays)
}

function shiftDays(key: string, days: number): string {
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
  return shiftDays(weekStart, weeks * 7)
}

export function weekDays(weekStart: string): string[] {
  return DAY_LABELS.map((_, index) => shiftDays(weekStart, index))
}

export function dayLabel(key: string): string {
  return DAY_LABELS[weekdayIndex(key)]
}

/** '2026-12-25' as '25.12.2026'. */
export function formatDate(key: string): string {
  const [year, month, day] = key.split('-')
  return `${day}.${month}.${year}`
}

export function weekRangeLabel(weekStart: string): string {
  const format = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: 'short', timeZone: 'UTC' })
  return `${format.format(utcTime(weekStart))} – ${format.format(utcTime(weekStart, 6))}`
}
