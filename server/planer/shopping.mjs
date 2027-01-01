import { sameIngredient } from '../../shared/ingredients.mjs'
import { amountOf, writeAmount } from './amounts.mjs'
import { addDays, isoWeekOf } from './dates.mjs'
import { inWeek, presentAt } from './views.mjs'

// The shopping list: what the planned meals need, less what is at home (rules 7 and 15).

// Smaller than this is a rounding error of the computer, not food.
const NOTHING = 1e-6
// The size of a need without a number: it is there as a whole, or it is missing as a whole.
const UNDIVIDED = 1

function carryType(source) {
  if (source.type === 'travel') return 'carryFromTravel'
  return source.isPrimary ? 'carryFromFlatA' : 'carryFromFlatB'
}

// Who is at the flat the day before buys, else who is there on the day.
function buyer(presence, flatId, date) {
  const at = (day) => presence.find((row) => row.flatId === flatId && row.date === day)?.personId
  return at(addDays(date, -1)) ?? at(date)
}

// Who last travels from the source flat to the flat on or before the day carries.
function carrier(presence, sourceFlatId, flatId, date) {
  return presence
    .filter((row) => row.travelOriginFlatId === sourceFlatId && row.flatId === flatId && row.date <= date)
    .sort((a, b) => a.date.localeCompare(b.date))
    .at(-1)?.personId
}

function stockOf(flat) {
  return flat.fridgeContents.map((item) => {
    const amount = amountOf(item)
    return { ingredient: item.ingredient, kind: amount?.kind, left: amount?.least ?? Infinity }
  })
}

// A past day takes no amount from what is there now: what is there counts as enough for it.
function needOf(ingredient, flat, date, today) {
  const amount = date >= today ? amountOf(ingredient) : null
  const counted = amount?.most > 0 ? amount : null
  const size = counted?.most ?? UNDIVIDED
  return { ingredient, flat, date, amount: counted, size, missing: size, carried: [] }
}

/** Takes what the stock has for the need, and returns the size that it took. */
function take(stock, need) {
  const there = stock.filter((item) => item.left > NOTHING && sameIngredient(item.ingredient, need.ingredient.name))
  if (there.length === 0) return 0
  // Without two amounts of one kind nothing can be subtracted: what is there counts as enough.
  if (there.some((item) => !need.amount || item.kind !== need.amount.kind)) return need.missing
  const before = need.missing
  return there.reduce((taken, item) => {
    const part = Math.min(item.left, before - taken)
    item.left -= part
    return taken + part
  }, 0)
}

function takeAtHome(need, stocks) {
  need.missing -= take(stocks.get(need.flat.id), need)
}

function takeElsewhere(need, flats, stocks) {
  for (const source of flats) {
    if (need.missing <= NOTHING) return
    if (source.id === need.flat.id) continue
    const size = take(stocks.get(source.id), need)
    if (size > 0) need.carried.push({ source, size })
    need.missing -= size
  }
}

// Each flat keeps what its own meals of the week need. Only the rest is carried to another flat.
function shareOutInWeek(needs, flats, stocks) {
  for (const need of needs) takeAtHome(need, stocks)
  for (const need of needs) takeElsewhere(need, flats, stocks)
}

// The past days first, because they take nothing away. Then week by week, so that the list of a later week
// counts what the list of this week already gave away.
function shareOutStock(needs, flats, today) {
  const stocks = new Map(flats.map((flat) => [flat.id, stockOf(flat)]))
  const byDay = needs.toSorted((a, b) => a.date.localeCompare(b.date))
  const weeks = Map.groupBy(byDay, (need) => (need.date < today ? 'past' : isoWeekOf(need.date).weekStart))
  for (const ofWeek of weeks.values()) shareOutInWeek(ofWeek, flats, stocks)
}

function amountText({ ingredient, amount, size }, part) {
  if (!amount || Math.abs(size - part) <= NOTHING) return { quantity: ingredient.quantity, unit: ingredient.unit }
  return writeAmount(part, amount)
}

function listItem(need, size, acquisition, assignedTo) {
  return {
    ingredient: need.ingredient.name,
    ...amountText(need, size),
    flatId: need.flat.id,
    neededByDate: need.date,
    ...acquisition,
    ...(assignedTo && { assignedTo }),
  }
}

function listItems(need, presence) {
  const { flat, date, missing } = need
  const carried = need.carried.map(({ source, size }) => {
    const acquisition = { acquisitionType: carryType(source), sourceFlatId: source.id }
    return listItem(need, size, acquisition, carrier(presence, source.id, flat.id, date))
  })
  if (missing <= NOTHING) return carried
  return [...carried, listItem(need, missing, { acquisitionType: 'buyFresh' }, buyer(presence, flat.id, date))]
}

function needsOf({ plans, flats, presence, today }) {
  return plans
    .filter((plan) => presentAt(presence, plan.date, plan.flatId).length > 0)
    .flatMap((plan) => {
      const flat = flats.find((f) => f.id === plan.flatId)
      if (!flat) return []
      return plan.meals
        .flatMap((meal) => meal.ingredients)
        .map((ingredient) => needOf(ingredient, flat, plan.date, today))
    })
}

/**
 * `presence` and `plans` hold the months of the week, and the months from `today` up to the week: the meals
 * before the week use what is at home first. A plan counts only when somebody is at its flat that day.
 */
export function shoppingList({ week, today, flats, presence, plans }) {
  const isListed = ({ date }) => inWeek(week, date)
  const counts = (plan) => isListed(plan) || (plan.date >= today && plan.date < week.weekStart)
  const needs = needsOf({ plans: plans.filter(counts), flats, presence, today })
  shareOutStock(needs, flats, today)
  return { ...week, items: needs.filter(isListed).flatMap((need) => listItems(need, presence)) }
}
