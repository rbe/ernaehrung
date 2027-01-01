// id: ADR-2026-12-25-qth
import { describe, expect, it } from 'vitest'
import { ALL_CATEGORIES } from '../../shared/ingredients.mjs'
import {
  adaptPrompt,
  parseAdaptedIngredients,
  parseSuggestedRecipes,
  suggestPrompt,
  parseWordSuggestions,
  RecipeReplyError,
  wordsPrompt,
} from './recipe-ai.mjs'

const UNUSABLE = 'Die KI-Antwort war nicht verwertbar. Bitte erneut versuchen.'
const rice = { name: 'Reis', quantity: '200', unit: 'g' }

describe('prompts', () => {
  it('say what the profiles want and name no person', () => {
    const prompt = suggestPrompt({
      mealType: 'dinner',
      count: 2,
      mergedProfile: {
        personIds: ['person-7'],
        excludedIngredients: ['Fleisch'],
        allowedCategories: ALL_CATEGORIES.filter((group) => group !== 'seafood'),
        cuisinePreferences: ['Thai'],
        recipeSearchKeywords: [],
        maxPrepTimeMins: null,
        kitchenCapability: 'full',
      },
    })

    expect(prompt).toContain('Excluded ingredients: Fleisch')
    expect(prompt).toContain('Excluded food groups: Meeresfrüchte\n')
    expect(prompt).toContain('Cuisine preferences: Thai')
    expect(prompt).toContain('Meal type: Abendessen')
    expect(prompt).toContain('Count: 2')
    expect(prompt).toContain('German')
    expect(prompt).not.toContain('person-7')
  })

  it('give the title, the ingredients, and the excluded words to adapt', () => {
    const prompt = adaptPrompt({
      title: 'Reispfanne',
      ingredients: [rice],
      excluded: ['Reis', 'Nüsse'],
      allowedCategories: ALL_CATEGORIES,
    })

    expect(prompt).toContain('Recipe title: Reispfanne')
    expect(prompt).toContain('- 200 g Reis')
    expect(prompt).toContain('Excluded ingredients to avoid: Reis, Nüsse')
    expect(prompt).toContain('Excluded food groups: -')
  })
})

describe('reply of the model', () => {
  it('reads a fenced reply and fills what is missing', () => {
    const reply = '```json\n[{"title":" Suppe ","ingredients":[{"name":"Lauch","quantity":2}]}]\n```'

    expect(parseSuggestedRecipes(reply)).toEqual([
      {
        title: 'Suppe',
        sourceType: 'aiGenerated',
        prepTimeMins: 15,
        cookTimeMins: 20,
        servings: 2,
        ingredients: [{ name: 'Lauch', quantity: '2', unit: '', isOptional: false }],
        steps: [],
        tags: [],
      },
    ])
  })

  it('cuts and clamps what the server would refuse', () => {
    const long = 'x'.repeat(6000)
    const [recipe] = parseSuggestedRecipes(
      JSON.stringify([
        {
          title: long,
          description: long,
          prepTimeMins: -5,
          cookTimeMins: 9999,
          servings: 2.6,
          ingredients: [{ name: long, quantity: long, unit: long, substituteFor: long }, { name: ' ' }, null],
          steps: [long, 7, ...Array(300).fill('a')],
          tags: [long],
        },
        { title: 'ohne Zutaten', ingredients: [] },
      ]),
    )

    expect(recipe.title).toHaveLength(200)
    expect(recipe.description).toHaveLength(5000)
    expect([recipe.prepTimeMins, recipe.cookTimeMins, recipe.servings]).toEqual([0, 1440, 3])
    expect(recipe.ingredients).toHaveLength(1)
    const [first] = recipe.ingredients
    expect([first.name, first.quantity, first.unit, first.substituteFor].map((value) => value?.length)).toEqual([
      200, 50, 50, 200,
    ])
    expect(recipe.steps).toHaveLength(200)
    expect(recipe.steps[0]).toHaveLength(5000)
    expect(recipe.tags[0]).toHaveLength(200)
  })

  it('keeps at most five suggestions and 200 ingredients', () => {
    const one = { title: 'a', ingredients: Array(300).fill(rice) }
    const recipes = parseSuggestedRecipes(JSON.stringify(Array(9).fill(one)))

    expect(recipes).toHaveLength(5)
    expect(recipes[0].ingredients).toHaveLength(200)
  })

  it.each(['geheim kein JSON', '{"title":"geheim"}', '[]', '[{"title":"geheim"}]'])(
    'refuses %s without quoting it',
    (reply) => {
      for (const parse of [parseSuggestedRecipes, parseAdaptedIngredients]) {
        expect(() => parse(reply)).toThrow(UNUSABLE)
        try {
          parse(reply)
        } catch (error) {
          expect(`${String(error)} ${String(error.cause)}`).not.toContain('geheim')
        }
      }
    },
  )
})

describe('the question about words', () => {
  it('holds the names and the groups of the contract', () => {
    const prompt = wordsPrompt(['Zorbel', 'Kamut "fein"'])
    expect(prompt).toContain('- "Zorbel"\n- "Kamut \\"fein\\""')
    for (const group of ALL_CATEGORIES) expect(prompt).toContain(`- ${group}: `)
  })

  it('reads only asked names with known groups', () => {
    const reply = JSON.stringify([
      { name: ' zorbel', categories: ['fish', 'dairy', 'nonsense'] },
      { name: 'Fremd', categories: ['fish'] },
      { name: 'Kamut', categories: 'grains' },
      null,
    ])
    expect(parseWordSuggestions(reply, ['Zorbel', 'Kamut', 'Ohne'])).toEqual([
      { name: 'Zorbel', categories: ['dairy', 'fish'] },
    ])
    expect(parseWordSuggestions('[]', ['Zorbel'])).toEqual([])
    expect(() => parseWordSuggestions('Zorbel ist Fisch', ['Zorbel'])).toThrow(RecipeReplyError)
  })
})
