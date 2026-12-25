import { randomUUID } from 'node:crypto'

const ALL_CATEGORIES = [
  'vegetables',
  'fruits',
  'grains',
  'legumes',
  'dairy',
  'eggs',
  'fish',
  'seafood',
  'poultry',
  'redMeat',
  'processedMeat',
  'herbsSpices',
  'condiments',
  'oils',
  'sweets',
  'beverages',
  'other',
]

const PLANT_CATEGORIES = [
  'vegetables',
  'fruits',
  'grains',
  'legumes',
  'herbsSpices',
  'condiments',
  'oils',
  'sweets',
  'beverages',
  'other',
]

export { ALL_CATEGORIES }

const STARTERS = [
  { name: 'Alles', description: 'Ohne Einschränkungen.', allowedCategories: ALL_CATEGORIES, isDefault: true },
  {
    name: 'Vegetarisch',
    description: 'Ohne Fleisch, Geflügel und Fisch.',
    tags: ['pflanzenbetont'],
    allowedCategories: [...PLANT_CATEGORIES, 'dairy', 'eggs'],
    excludedIngredients: ['Fleisch', 'Geflügel', 'Fisch', 'Schwein', 'Rind', 'Lamm'],
  },
  {
    name: 'Vegan',
    description: 'Ohne tierische Produkte.',
    tags: ['pflanzlich'],
    allowedCategories: PLANT_CATEGORIES,
    excludedIngredients: ['Fleisch', 'Geflügel', 'Fisch', 'Milchprodukte', 'Eier', 'Honig'],
  },
  {
    name: 'TCM',
    description: 'Traditionelle Chinesische Medizin: wärmend, saisonal, Qi-stärkend.',
    tags: ['wärmend', 'saisonal', 'nährend', 'Qi-stärkend'],
    allowedCategories: ALL_CATEGORIES,
    excludedIngredients: ['Rohkost', 'kalte Speisen', 'Milchprodukte', 'raffinierter Zucker', 'Alkohol'],
    cuisinePreferences: ['Chinesisch', 'Japanisch'],
  },
]

/** Returns a new FoodProfile with every default, and the fields of `input` above them. */
export function newFoodProfile(input) {
  return {
    id: randomUUID(),
    tags: [],
    allowedCategories: [],
    excludedIngredients: [],
    assignedTo: [],
    recipeSearchKeywords: [],
    cuisinePreferences: [],
    complexityRange: 2,
    maxPrepTimeMins: null,
    isDefault: false,
    ...input,
  }
}

/** Writes the four starter profiles when profiles.json does not exist (rule 8). Returns whether it wrote. */
export function seedStarterProfiles(files) {
  if (files.exists('profiles')) return false
  files.writeList('profiles', STARTERS.map(newFoodProfile))
  return true
}
