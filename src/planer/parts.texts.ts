import type { Language } from '../language'

const de = {
  name: 'Zutat',
  quantity: 'Menge',
  unit: 'Einheit',
  removeIngredient: (at: number) => `Zutat ${at} entfernen`,
  addIngredient: 'Zutat hinzufügen',
}

type IngredientTexts = typeof de

const en: IngredientTexts = {
  name: 'Ingredient',
  quantity: 'Amount',
  unit: 'Unit',
  removeIngredient: (at) => `Remove ingredient ${at}`,
  addIngredient: 'Add ingredient',
}

export const INGREDIENT_TEXTS: Record<Language, IngredientTexts> = { de, en }
