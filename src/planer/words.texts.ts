import type { Language } from '../language'

const de = {
  title: 'Eigene Zutaten',
  sub: 'Gib einer Zutat, die die Wortliste nicht kennt, ihre Lebensmittelgruppen. Dann zählt sie für die ausgeschlossenen Gruppen jedes Profils. „Gluten“ und „Milch“ findet eine Gruppe nicht.',
  unknown: 'Unbekannte Zutaten deiner Rezepte',
  noneUnknown: 'Die Wortliste kennt jede Zutat deiner Rezepte.',
  more: (count: number) => `Und ${count} weitere. Sie erscheinen, sobald die ersten eine Gruppe haben.`,
  own: 'Zutaten mit eigenen Gruppen',
  add: 'Zutat hinzufügen',
  name: 'Zutat',
  groups: 'Lebensmittelgruppen',
  choose: 'Gruppen wählen',
  chooseNamed: (name: string) => `Gruppen für ${name} wählen`,
  suggested: 'Vorschlag der KI:',
  noGroup: 'Wähle mindestens eine Gruppe.',
  accept: 'Übernehmen',
  acceptNamed: (name: string) => `Vorschlag für ${name} übernehmen`,
  ask: 'KI nach Gruppen fragen',
  asking: 'KI wird gefragt …',
  answered: (count: number, asked: number) =>
    count === 0
      ? 'Die KI kennt keine dieser Zutaten.'
      : `Die KI schlägt für ${count} von ${asked} Zutaten Gruppen vor.`,
  whatIsSent: 'Sie enthält nur die Namen dieser Zutaten. Gespeichert wird erst, was du übernimmst.',
  withAi: 'Mit einer eingerichteten KI kannst du dir Gruppen vorschlagen lassen.',
  confirmDelete: (name: string) => `Die Gruppen von „${name}“ löschen?`,
}

type WordTexts = typeof de

const en: WordTexts = {
  title: 'Own ingredients',
  sub: 'Give an ingredient that the word list does not know its food groups. Then it counts for the excluded groups of each profile. A group does not find “Gluten” or “Milch”.',
  unknown: 'Unknown ingredients of your recipes',
  noneUnknown: 'The word list knows each ingredient of your recipes.',
  more: (count) => `And ${count} more. They appear when the first ones have a group.`,
  own: 'Ingredients with your own groups',
  add: 'Add an ingredient',
  name: 'Ingredient',
  groups: 'Food groups',
  choose: 'Choose groups',
  chooseNamed: (name) => `Choose groups for ${name}`,
  suggested: 'Suggested by the AI:',
  noGroup: 'Choose at least one group.',
  accept: 'Accept',
  acceptNamed: (name) => `Accept the suggestion for ${name}`,
  ask: 'Ask the AI for groups',
  asking: 'Asking the AI …',
  answered: (count, asked) =>
    count === 0
      ? 'The AI knows none of these ingredients.'
      : `The AI suggests groups for ${count} of ${asked} ingredients.`,
  whatIsSent: 'It holds only the names of these ingredients. Only what you accept is stored.',
  withAi: 'When an AI is set up, it can suggest groups.',
  confirmDelete: (name) => `Delete the groups of “${name}”?`,
}

export const WORD_TEXTS: Record<Language, WordTexts> = { de, en }
