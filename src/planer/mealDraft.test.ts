// id: ADR-2026-12-25-qth
import { expect, it } from 'vitest'
import { ALL_CATEGORIES, ownWordsOf } from '../../shared/ingredients.mjs'
import { ingredientMarks } from './mealDraft'
import { DAY } from './testData.test.helper'

it('marks an ingredient as the server does: by its food, its group, and what is at home', () => {
  const profile = {
    ...DAY.mergedProfile,
    excludedIngredients: ['Fisch'],
    allowedCategories: ALL_CATEGORIES.filter((group) => group !== 'dairy'),
  }
  const marksOf = (name: string) => ingredientMarks(name, profile, ['ei'])
  expect(marksOf('Lachsfilet')).toEqual({ excluded: true, inFridge: false })
  expect(marksOf('Gouda')).toEqual({ excluded: true, inFridge: false })
  expect(marksOf('Eier')).toEqual({ excluded: false, inFridge: true })
  expect(marksOf(' ')).toEqual({ excluded: false, inFridge: false })
})

it('marks a name by the groups that the person gave it', () => {
  const ownWords = ownWordsOf([{ name: 'Zorbel', categories: ['redMeat'] }])
  expect(ingredientMarks('Zorbel', DAY.mergedProfile, [], ownWords).excluded).toBe(true)
  expect(ingredientMarks('Zorbel', DAY.mergedProfile, []).excluded).toBe(false)
})
