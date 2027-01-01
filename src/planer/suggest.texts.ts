import type { Language } from '../language'

const de = {
  title: 'Rezept finden',
  day: 'Tag',
  nobody: 'Keine Anwesenheit für diesen Tag und diese Wohnung. Vorschläge brauchen mindestens eine anwesende Person.',
  meal: 'Mahlzeit',
  count: 'Anzahl',
  ask: 'Vorschläge holen',
  asking: 'Suche läuft …',
  times: (prep?: number, cook?: number) => `${prep ?? ''} Min. Vorbereitung · ${cook ?? ''} Min. Kochen`,
  saved: 'Übernommen',
  save: 'In die Rezepte übernehmen',
  openSaved: 'Rezept öffnen',
}

type SuggestTexts = typeof de

const en: SuggestTexts = {
  title: 'Find a recipe',
  day: 'Day',
  nobody: 'Nobody is in this flat on this day. Suggestions need at least one person who is there.',
  meal: 'Meal',
  count: 'Number',
  ask: 'Get suggestions',
  asking: 'Searching …',
  times: (prep, cook) => `${prep ?? ''} min preparation · ${cook ?? ''} min cooking`,
  saved: 'Added',
  save: 'Add to the recipes',
  openSaved: 'Open the recipe',
}

export const SUGGEST_TEXTS: Record<Language, SuggestTexts> = { de, en }
