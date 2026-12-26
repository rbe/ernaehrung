import type { MealType } from '../../shared/types'
import { MEAL_TYPES } from './labels'

/** The day that a page works for, as it stands in the query. An empty string means none. */
export type DayQuery = { date: string; flatId: string; mealType?: MealType }

function isCalendarDay(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false
  const time = Date.parse(`${text}T00:00:00Z`)
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(text)
}

/** Drops a date that is not a calendar day and a meal type that does not exist. The flat is checked by its user. */
export function readDayQuery(search = window.location.search): DayQuery {
  const query = new URLSearchParams(search)
  const date = query.get('date') ?? ''
  const mealType = MEAL_TYPES.find((type) => type === query.get('mealType'))
  return { date: isCalendarDay(date) ? date : '', flatId: query.get('flatId') ?? '', mealType }
}

/** The query that passes the day on to another page, without the parts that are missing. */
export function dayParams(day: DayQuery): string {
  return new URLSearchParams(Object.entries(day).filter((entry): entry is [string, string] => !!entry[1])).toString()
}

export function recipeHref(recipeId: string, params: string): string {
  const id = `rezept?id=${encodeURIComponent(recipeId)}`
  return params ? `${id}&${params}` : id
}
