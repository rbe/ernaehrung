import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isoWeekOf, localToday } from './dates.mjs'
import { shoppingList } from './shopping.mjs'
import { startPlanner } from './test-harness.mjs'

// id: ADR-2026-12-25-qth

const need = (name, quantity = '', unit = '') => ({ name, quantity, unit })
const item = (ingredient, quantity, unit) => ({ ingredient, quantity, unit })
const flat = (id, ...fridgeContents) => ({ id, type: 'home', isPrimary: id === 'home', fridgeContents })
const plan = (date, flatId, ...ingredients) => ({ date, flatId, meals: [{ ingredients }] })

// Somebody is at the flat on each day of a plan.
function listOf(flats, plans, { today = '2026-12-21', date = '2026-12-25' } = {}) {
  const presence = plans.map((row) => ({ personId: 'kim', date: row.date, flatId: row.flatId }))
  return shoppingList({ week: isoWeekOf(date), today, flats, presence, plans }).items
}
const shown = (items) =>
  items.map((row) => [row.neededByDate.slice(-2), row.ingredient, row.quantity, row.unit, row.sourceFlatId ?? 'buy'])
const forOneDay = (fridge, ...needs) =>
  shown(listOf([flat('home', ...fridge)], [plan('2026-12-25', 'home', ...needs)])).map((row) => row.slice(1, 4))

describe('rule 15: the list subtracts what is at home', () => {
  it('lists only the missing part', () => {
    expect(forOneDay([item('Ei', '2')], need('Eier', '6'))).toEqual([['Eier', '4', '']])
    expect(forOneDay([item('Mehl', '300', 'g')], need('Mehl', '1', 'kg'))).toEqual([['Mehl', '0,7', 'kg']])
    expect(forOneDay([item('Milch', '0,5', 'l')], need('Milch', '200', 'ml'))).toEqual([])
    expect(forOneDay([item('Ei', '2'), item('Eier', '3', 'Stück')], need('Eier', '6'))).toEqual([['Eier', '1', '']])
  })

  it('leaves nothing over when the amounts are equal', () => {
    expect(forOneDay([item('Mehl', '0,1', 'kg'), item('mehl ', '200', 'g')], need('Mehl', '0,3', 'kg'))).toEqual([])
  })

  it('takes the larger end of a range as needed, and the smaller end as at home', () => {
    expect(forOneDay([item('Zwiebel', '1-2')], need('Zwiebeln', '2-3'))).toEqual([['Zwiebeln', '2', '']])
  })

  it('counts an entry as enough when nothing can be subtracted', () => {
    expect(forOneDay([item('Ei')], need('Eier', '6'))).toEqual([])
    expect(forOneDay([item('Mehl', '1', 'Packung')], need('Mehl', '500', 'g'))).toEqual([])
    expect(forOneDay([item('Salz', '500', 'g')], need('Salz', 'etwas'))).toEqual([])
    expect(forOneDay([item('Ei', '2'), item('Eier')], need('Eier', '6'))).toEqual([])
  })

  it('counts an entry with the amount 0 as not there', () => {
    expect(forOneDay([item('Salz', '0', 'g')], need('Salz'), need('Salz', '5', 'g'))).toEqual([
      ['Salz', '', ''],
      ['Salz', '5', 'g'],
    ])
  })

  it('uses what is at home only once in the week, for the earliest day first', () => {
    const plans = [
      plan('2026-12-27', 'home', need('Eier', '4')),
      plan('2026-12-25', 'home', need('Ei', '3'), need('Eier', '2')),
    ]
    expect(shown(listOf([flat('home', item('Ei', '6'))], plans))).toEqual([['27', 'Eier', '3', '', 'buy']])
  })

  it('takes nothing for a past day, and counts what is there as enough for it', () => {
    const plans = [
      plan('2026-12-21', 'home', need('Eier', '4'), need('Lauch', '1')),
      plan('2026-12-25', 'home', need('Eier', '7')),
    ]
    const flats = [flat('home', item('Ei', '6'))]
    expect(shown(listOf(flats, plans, { today: '2026-12-24' }))).toEqual([
      ['21', 'Lauch', '1', '', 'buy'],
      ['25', 'Eier', '1', '', 'buy'],
    ])
  })

  it('still carries what a flat has now, whatever it needed on a past day', () => {
    const plans = [plan('2026-12-21', 'away', need('Eier', '6')), plan('2026-12-25', 'home', need('Eier', '6'))]
    const flats = [flat('home'), flat('away', item('Ei', '6'))]
    expect(shown(listOf(flats, plans, { today: '2026-12-24' }))).toEqual([['25', 'Eier', '6', '', 'away']])
  })

  it('lists nothing to buy for a past day when another flat has the food now', () => {
    const plans = [plan('2026-12-21', 'home', need('Eier', '2')), plan('2026-12-25', 'away', need('Eier', '2'))]
    const flats = [flat('home'), flat('away', item('Ei', '2'))]
    expect(shown(listOf(flats, plans, { today: '2026-12-24' }))).toEqual([['21', 'Eier', '2', '', 'away']])
  })

  it('promises the same food not in two weeks', () => {
    const plans = [plan('2026-12-25', 'home', need('Eier', '6')), plan('2026-12-30', 'away', need('Eier', '6'))]
    const flats = [flat('home'), flat('away', item('Ei', '6'))]
    expect(shown(listOf(flats, plans))).toEqual([['25', 'Eier', '6', '', 'away']])
    expect(shown(listOf(flats, plans, { date: '2026-12-30' }))).toEqual([['30', 'Eier', '6', '', 'buy']])
  })

  it('lets the days from today up to a later week use it first, and does not list them', () => {
    const plans = [
      plan('2026-12-23', 'home', need('Eier', '1')),
      plan('2026-12-25', 'home', need('Eier', '4')),
      plan('2026-12-28', 'home', need('Eier', '6')),
    ]
    const options = { today: '2026-12-24', date: '2026-12-28' }
    expect(shown(listOf([flat('home', item('Ei', '6'))], plans, options))).toEqual([['28', 'Eier', '4', '', 'buy']])
  })

  it('carries what another flat has left after its own meals, and lists the rest to buy', () => {
    const flats = [flat('home', item('Ei', '1')), flat('away', item('Ei', '5')), flat('third', item('Ei', '1'))]
    const plans = [
      plan('2026-12-24', 'home', need('Eier', '10')),
      plan('2026-12-25', 'away', need('Eier', '3')),
      plan('2026-12-26', 'home', need('Eier', '1')),
    ]
    expect(shown(listOf(flats, plans))).toEqual([
      ['24', 'Eier', '2', '', 'away'],
      ['24', 'Eier', '1', '', 'third'],
      ['24', 'Eier', '6', '', 'buy'],
      ['26', 'Eier', '1', '', 'buy'],
    ])
  })
})

describe('rule 15: over HTTP', () => {
  let app
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 30, 12) })
    app = await startPlanner()
  })
  afterEach(async () => {
    vi.useRealTimers()
    await app.stop()
  })

  it('reads the months from today up to the week', async () => {
    const api = (method, pathname, body) => app.call(method, `/api/planer/${pathname}`, body)
    const kim = await app.create('persons', { name: 'Kim' })
    const home = await app.create('flats', { name: 'Nord', type: 'home', isPrimary: true })
    await api('PUT', `flats/${home.id}/fridge/Ei`, { quantity: '6' })
    for (const date of ['2026-12-31', '2027-01-20', '2027-02-03', '2027-02-20']) {
      await api('PUT', `presence/${date}/${kim.id}`, { flatId: home.id })
      const meals = [{ id: date, type: 'dinner', ingredients: [need('Eier', '2')] }]
      await api('PUT', `mealplans/${date}/${home.id}`, { meals })
    }
    const amounts = async (date) => (await api('GET', `shopping?date=${date}`)).body.items.map((row) => row.quantity)
    expect(await amounts('2027-02-03')).toEqual([])
    expect(await amounts('2027-02-20')).toEqual(['2'])
  })

  it('takes the day of the local calendar', () => {
    expect(localToday(new Date(2027, 0, 5, 0, 30))).toBe('2027-01-05')
  })
})
