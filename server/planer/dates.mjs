// Calendar days as `YYYY-MM-DD` text. All arithmetic is in UTC, so no time zone moves a day.
// Only localToday reads the calendar of the machine.

// The years 1900 to 2999: outside them, the week of a day can leave the four-digit years.
export function isCalendarDay(value) {
  if (typeof value !== 'string' || !/^(19|2\d)\d{2}-\d{2}-\d{2}$/.test(value)) return false
  const probe = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(probe.getTime()) && probe.toISOString().slice(0, 10) === value
}

export function addDays(date, days) {
  const day = new Date(`${date}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() + days)
  return day.toISOString().slice(0, 10)
}

export function monthOf(date) {
  return date.slice(0, 7)
}

/** Returns the Monday and the Sunday of the ISO week of `date`. */
export function isoWeekOf(date) {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay()
  const weekStart = addDays(date, -((weekday + 6) % 7))
  return { weekStart, weekEnd: addDays(weekStart, 6) }
}

export function localToday(now = new Date()) {
  const twoDigits = (value) => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`
}
