import type { Flat, KitchenCapability, MealType, Recipe, ShoppingItem } from '../../shared/types'

export const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack']

export const MEAL_TYPE_LABEL: Record<MealType, string> = {
  breakfast: 'Frühstück',
  lunch: 'Mittagessen',
  dinner: 'Abendessen',
  snack: 'Snack',
}

export const SOURCE_LABEL: Record<Recipe['sourceType'], string> = {
  webFound: 'URL',
  aiGenerated: 'KI',
  userCreated: 'Manuell',
}

export const FLAT_TYPE_LABEL: Record<Flat['type'], string> = {
  home: 'Heimwohnung',
  travel: 'Reisewohnung',
}

export const KITCHEN_LABEL: Record<KitchenCapability, string> = {
  full: 'Vollausstattung',
  basic: 'Grundausstattung (max. 30 Min.)',
  none: 'Keine Küche',
}

export const ACQUISITION_LABEL: Record<ShoppingItem['acquisitionType'], string> = {
  buyFresh: 'Frisch einkaufen',
  carryFromFlatA: 'Mitbringen aus Wohnung A',
  carryFromFlatB: 'Mitbringen aus Wohnung B',
  carryFromTravel: 'Mitbringen aus Reisewohnung',
}

/** The colours that a person can have. The name says the choice without the colour. */
export const PERSON_COLOURS = [
  { hex: '#4f46e5', name: 'Indigo' },
  { hex: '#0f766e', name: 'Petrol' },
  { hex: '#b45309', name: 'Bernstein' },
  { hex: '#be185d', name: 'Beere' },
  { hex: '#15803d', name: 'Grün' },
  { hex: '#1d4ed8', name: 'Blau' },
]

export function colourName(hex: string): string {
  return PERSON_COLOURS.find((colour) => colour.hex === hex.toLowerCase())?.name ?? 'Eigene Farbe'
}
