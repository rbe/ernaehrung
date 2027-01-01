import type { FoodCategory, FoodProfile, MergedProfile, OwnWord } from './types'

export const ALL_CATEGORIES: FoodCategory[]
/** The own words for a lookup by food. */
export type OwnWordLookup = ReadonlyMap<string, FoodCategory[]>
export function ownWordsOf(words: OwnWord[]): OwnWordLookup
/** The names without a second one of the same food. */
export function onePerFood(names: string[]): string[]
/** False for a name without a known word. */
export function isKnown(name: string, ownWords?: OwnWordLookup): boolean
/** The food groups in a name. Empty for a name that is not known. */
export function foodGroupsOf(name: string, ownWords?: OwnWordLookup): FoodCategory[]
/** The food groups that a profile allows. A profile without a list allows each one. */
export function allowedGroups(profile: Pick<FoodProfile, 'allowedCategories'>): FoodCategory[]
/** True when the name holds an excluded ingredient, or a food of a group that is not allowed. */
export function excludes(
  limits: Pick<MergedProfile, 'excludedIngredients' | 'allowedCategories'>,
  name: string,
  ownWords?: OwnWordLookup,
): boolean
/** True when two names mean the same food. In doubt it is false. */
export function sameIngredient(a: string, b: string): boolean
