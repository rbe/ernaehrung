import type { FoodCategory, FoodProfile, MergedProfile } from './types'

export const ALL_CATEGORIES: FoodCategory[]
/** The food groups in a name. Empty for a name that is not known. */
export function foodGroupsOf(name: string): FoodCategory[]
/** The food groups that a profile allows. A profile without a list allows each one. */
export function allowedGroups(profile: Pick<FoodProfile, 'allowedCategories'>): FoodCategory[]
/** True when the name holds an excluded ingredient, or a food of a group that is not allowed. */
export function excludes(
  limits: Pick<MergedProfile, 'excludedIngredients' | 'allowedCategories'>,
  name: string,
): boolean
/** True when two names mean the same food. In doubt it is false. */
export function sameIngredient(a: string, b: string): boolean
