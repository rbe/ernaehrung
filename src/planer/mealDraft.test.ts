// id: ADR-2026-12-25-qth
import { describe, expect, it } from 'vitest'
import { ALL_CATEGORIES, ownWordsOf } from '../../shared/ingredients.mjs'
import type { Meal, ShoppingItem } from '../../shared/types'
import { amountsOf, ingredientMarks, mealsToStore, mergedMeals } from './mealDraft'
import { DAY } from './testData.test.helper'

it('marks an ingredient as the server does: by its food, its group, and what is at home', () => {
  const profile = {
    ...DAY.mergedProfile,
    excludedIngredients: ['Fisch'],
    allowedCategories: ALL_CATEGORIES.filter((group) => group !== 'dairy'),
  }
  const marksOf = (name: string) => {
    const { excluded, inFridge } = ingredientMarks(name, { profile, fridge: ['ei'], shopping: [] })
    return { excluded, inFridge }
  }
  expect(marksOf('Lachsfilet')).toEqual({ excluded: true, inFridge: false })
  expect(marksOf('Gouda')).toEqual({ excluded: true, inFridge: false })
  expect(marksOf('Eier')).toEqual({ excluded: false, inFridge: true })
  expect(marksOf(' ')).toEqual({ excluded: false, inFridge: false })
})

it('marks a name by the groups that the person gave it', () => {
  const sources = { profile: DAY.mergedProfile, fridge: [], shopping: [] }
  const ownWords = ownWordsOf([{ name: 'Zorbel', categories: ['redMeat'] }])
  expect(ingredientMarks('Zorbel', { ...sources, ownWords }).excluded).toBe(true)
  expect(ingredientMarks('Zorbel', sources).excluded).toBe(false)
})

it('names what the shopping list still has for an ingredient, apart from what another flat gives', () => {
  const row = { flatId: 'f1', neededByDate: '2026-12-25', unit: 'Stück' }
  const buy: ShoppingItem = { ...row, ingredient: 'Eier', quantity: '4', acquisitionType: 'buyFresh' }
  const bring: ShoppingItem = {
    ...row,
    ingredient: 'Ei',
    quantity: '2',
    acquisitionType: 'carryFromFlatB',
    sourceFlatId: 'f2',
  }
  const sources = { profile: DAY.mergedProfile, fridge: ['ei'], shopping: [buy, bring] }
  expect(ingredientMarks('Eier', sources)).toMatchObject({ inFridge: true, toBuy: [buy], toBring: [bring] })
  expect(ingredientMarks('Milch', sources)).toMatchObject({ inFridge: false, toBuy: [], toBring: [] })
  expect(amountsOf([buy, bring])).toBe('4 Stück + 2 Stück')
  expect(amountsOf([{ ...buy, quantity: '', unit: '' }])).toBe('')
})

const meal = (id: string, name = id, ...ingredients: string[]): Meal => ({
  id,
  type: 'dinner',
  name,
  ingredients: ingredients.map((ingredient) => ({ name: ingredient, quantity: '', unit: '' })),
})

describe('the meals of a day that two places change', () => {
  it('keeps a meal that came meanwhile, and applies only what the person changed', () => {
    const base = [meal('a'), meal('b'), meal('c')]
    const mine = [meal('a', 'mine'), meal('c'), meal('new')]
    const theirs = [meal('a'), meal('b'), meal('c', 'theirs'), meal('recipe')]
    expect(mergedMeals(base, mine, theirs)).toEqual([
      meal('a', 'mine'),
      meal('c', 'theirs'),
      meal('recipe'),
      meal('new'),
    ])
  })

  it('does not bring back an unchanged meal that another place removed', () => {
    expect(mergedMeals([meal('a'), meal('b')], [meal('a'), meal('b', 'mine')], [])).toEqual([meal('b', 'mine')])
  })

  it('keeps a blank row that the person just added', () => {
    const typed = meal('a', 'a', 'Reis', '')
    expect(mergedMeals([meal('a', 'a', 'Reis')], [typed], [meal('a', 'a', 'Reis')])).toEqual([typed])
  })

  it('stores no new blank meal, and keeps a stored meal that is blank now', () => {
    const stored = [meal('a', 'Suppe', 'Reis')]
    expect(mealsToStore([meal('a', '', ''), meal('new', ' ')], stored)).toEqual(stored)
    expect(mealsToStore([], stored)).toEqual([])
  })
})
