import type { Language } from '../language'

const de = {
  present: (count: number) => (count === 1 ? '1 Person anwesend' : `${count} Personen anwesend`),
  kitchen: (kitchen: string) => `Küche: ${kitchen}`,
  week: 'Woche',
  day: 'Tag',
  nobody: 'Keine Anwesenheit für diesen Tag und diese Wohnung',
  noKitchen: 'Keine Küche verfügbar',
  snacksOnly: 'Hier sind nur Snacks und Fertiges vorgesehen.',
  enterRecipe: 'Rezept eintragen',
  findRecipe: 'Rezept finden',
  inFridge: 'Im Kühlschrank',
  excluded: 'Ausgeschlossen',
  nothingPlanned: 'Noch nichts geplant.',
  dishName: 'Gerichtname',
  dish: 'Gericht',
  removeDish: 'Gericht entfernen',
  add: 'Hinzufügen',
  addMeal: (mealType: string) => `${mealType} hinzufügen`,
  saved: 'Gespeichert.',
}

type DayTexts = typeof de

const en: DayTexts = {
  present: (count) => (count === 1 ? '1 person present' : `${count} people present`),
  kitchen: (kitchen) => `Kitchen: ${kitchen}`,
  week: 'Week',
  day: 'Day',
  nobody: 'Nobody is in this flat on this day',
  noKitchen: 'No kitchen',
  snacksOnly: 'Only snacks and ready food are planned here.',
  enterRecipe: 'Enter a recipe',
  findRecipe: 'Find a recipe',
  inFridge: 'In the fridge',
  excluded: 'Excluded',
  nothingPlanned: 'Nothing planned yet.',
  dishName: 'Dish name',
  dish: 'Dish',
  removeDish: 'Remove dish',
  add: 'Add',
  addMeal: (mealType) => `Add ${mealType.toLowerCase()}`,
  saved: 'Saved.',
}

export const DAY_TEXTS: Record<Language, DayTexts> = { de, en }
