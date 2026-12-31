import type { Flat, KitchenCapability, MealType, Recipe, ShoppingItem } from '../../shared/types'
import type { Language } from '../language'
import type { Compatibility } from './recipeFilter'

export const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack']

/** The colours that a person can have. The name says the choice without the colour. */
export const PERSON_COLOURS = [
  { hex: '#4f46e5', key: 'indigo' },
  { hex: '#0f766e', key: 'teal' },
  { hex: '#b45309', key: 'amber' },
  { hex: '#be185d', key: 'berry' },
  { hex: '#15803d', key: 'green' },
  { hex: '#1d4ed8', key: 'blue' },
] as const

type ColourKey = (typeof PERSON_COLOURS)[number]['key']

export type Labels = {
  mealType: Record<MealType, string>
  source: Record<Recipe['sourceType'], string>
  flatType: Record<Flat['type'], string>
  kitchen: Record<KitchenCapability, string>
  acquisition: Record<ShoppingItem['acquisitionType'], string>
  compatibility: Record<Compatibility, string>
  colour: Record<ColourKey, string>
  ownColour: string
}

const de: Labels = {
  mealType: { breakfast: 'Frühstück', lunch: 'Mittagessen', dinner: 'Abendessen', snack: 'Snack' },
  source: { webFound: 'URL', aiGenerated: 'KI', userCreated: 'Manuell' },
  flatType: { home: 'Heimwohnung', travel: 'Reisewohnung' },
  kitchen: { full: 'Vollausstattung', basic: 'Grundausstattung (max. 30 Min.)', none: 'Keine Küche' },
  acquisition: {
    buyFresh: 'Frisch einkaufen',
    carryFromFlatA: 'Mitbringen aus Wohnung A',
    carryFromFlatB: 'Mitbringen aus Wohnung B',
    carryFromTravel: 'Mitbringen aus Reisewohnung',
  },
  compatibility: { full: 'Kompatibel', partial: 'Teilweise', conflict: 'Konflikt' },
  colour: { indigo: 'Indigo', teal: 'Petrol', amber: 'Bernstein', berry: 'Beere', green: 'Grün', blue: 'Blau' },
  ownColour: 'Eigene Farbe',
}

const en: Labels = {
  mealType: { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' },
  source: { webFound: 'URL', aiGenerated: 'AI', userCreated: 'Manual' },
  flatType: { home: 'Home flat', travel: 'Travel flat' },
  kitchen: { full: 'Fully equipped', basic: 'Basic equipment (max. 30 min)', none: 'No kitchen' },
  acquisition: {
    buyFresh: 'Buy fresh',
    carryFromFlatA: 'Bring from Flat A',
    carryFromFlatB: 'Bring from Flat B',
    carryFromTravel: 'Bring from the travel flat',
  },
  compatibility: { full: 'Compatible', partial: 'Partly', conflict: 'Conflict' },
  colour: { indigo: 'Indigo', teal: 'Teal', amber: 'Amber', berry: 'Berry', green: 'Green', blue: 'Blue' },
  ownColour: 'Own colour',
}

export const LABELS: Record<Language, Labels> = { de, en }

export function colourName(hex: string, labels: Labels): string {
  const colour = PERSON_COLOURS.find((candidate) => candidate.hex === hex.toLowerCase())
  return colour ? labels.colour[colour.key] : labels.ownColour
}
