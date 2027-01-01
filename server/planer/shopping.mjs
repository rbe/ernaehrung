import { sameIngredient } from '../../shared/ingredients.mjs'
import { amountOf, writeAmount } from './amounts.mjs'
import { addDays } from './dates.mjs'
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

function needOf(ingredient, flat, date) {
  const amount = amountOf(ingredient)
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

// What is at home is there now. So the meals from today on take it first, by day, and the past days last.
function byUse(today) {
  const isPast = (need) => Number(need.date < today)
  return (a, b) => isPast(a) - isPast(b) || a.date.localeCompare(b.date)
}

function shareOutStock(needs, flats, today) {
  const stocks = new Map(flats.map((flat) => [flat.id, stockOf(flat)]))
  const inOrder = needs.toSorted(byUse(today))
  // Each flat keeps what its own meals need. Only the rest is carried to another flat.
  for (const need of inOrder) takeAtHome(need, stocks)
  for (const need of inOrder) takeElsewhere(need, flats, stocks)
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

function needsOf(plans, flats, presence) {
  return plans
    .filter((plan) => presentAt(presence, plan.date, plan.flatId).length > 0)
    .flatMap((plan) => {
      const flat = flats.find((f) => f.id === plan.flatId)
      if (!flat) return []
      return plan.meals.flatMap((meal) => meal.ingredients).map((ingredient) => needOf(ingredient, flat, plan.date))
    })
}

/**
 * `presence` and `plans` hold the months of the week, and the months from `today` up to the week: the meals
 * before the week use what is at home first. A plan counts only when somebody is at its flat that day.
 */
export function shoppingList({ week, today, flats, presence, plans }) {
  const isListed = ({ date }) => inWeek(week, date)
  const counts = (plan) => isListed(plan) || (plan.date >= today && plan.date < week.weekStart)
  const needs = needsOf(plans.filter(counts), flats, presence)
  shareOutStock(needs, flats, today)
  return { ...week, items: needs.filter(isListed).flatMap((need) => listItems(need, presence)) }
}
