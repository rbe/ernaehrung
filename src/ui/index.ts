// The UI package of the diary and the food planner (docs/adr/ADR-0010.md rule 5, rule 9 of the
// contract of rbe/orgme-contract). OrgMe imports "foodie/ui". The
// consumer provides react, react-dom, @rbe/orgme-contract, and
// @rbe/orgme-ui. The package loads the colour variables of @rbe/orgme-ui.
// The fonts and the styles come with "@rbe/orgme-ui/styles.css" of the consumer.
import type { SubsystemLanguage, SubsystemNavGroup, SubsystemRoute, SubsystemUiPackage } from '@rbe/orgme-contract'
import { DiaryPage as Diary } from '../DiaryPage'
import { packagePage } from '../packagePage'
import { DayPage as Day } from '../planer/DayPage'
import { FlatsPage as Flats } from '../planer/FlatsPage'
import { FridgePage as Fridge } from '../planer/FridgePage'
import { PersonsPage as Persons } from '../planer/PersonsPage'
import { ProfilesPage as Profiles } from '../planer/ProfilesPage'
import { RecipePage as Recipe } from '../planer/RecipePage'
import { RecipesPage as Recipes } from '../planer/RecipesPage'
import { SetupPage as Setup } from '../planer/SetupPage'
import { ShoppingPage as Shopping } from '../planer/ShoppingPage'
import { SuggestPage as Suggest } from '../planer/SuggestPage'
import { WeekPage as Week } from '../planer/WeekPage'
import '@rbe/orgme-ui/tokens.css'
import '../styles.css'

export type { DiaryPageProps } from '../DiaryPage'

// Each page follows the language that the shell passes.
export const DiaryPage = packagePage(Diary)
export const DayPage = packagePage(Day)
export const FlatsPage = packagePage(Flats)
export const FridgePage = packagePage(Fridge)
export const PersonsPage = packagePage(Persons)
export const ProfilesPage = packagePage(Profiles)
export const RecipePage = packagePage(Recipe)
export const RecipesPage = packagePage(Recipes)
export const SetupPage = packagePage(Setup)
export const ShoppingPage = packagePage(Shopping)
export const SuggestPage = packagePage(Suggest)
export const WeekPage = packagePage(Week)

/** The pages of the diary and of the food planner. */
export const routes: SubsystemRoute[] = [
  { path: '', Page: DiaryPage },
  { path: 'woche', Page: WeekPage },
  { path: 'tag', Page: DayPage },
  { path: 'einkauf', Page: ShoppingPage },
  { path: 'kuehlschrank', Page: FridgePage },
  { path: 'rezepte', Page: RecipesPage },
  { path: 'rezept', Page: RecipePage },
  { path: 'vorschlaege', Page: SuggestPage },
  { path: 'profile', Page: ProfilesPage },
  { path: 'wohnungen', Page: FlatsPage },
  { path: 'personen', Page: PersonsPage },
  { path: 'einrichtung', Page: SetupPage },
]

/** The group of the subsystem in the sidebar. Each href is relative to the mount place, as each route path is. */
export const navGroup: SubsystemNavGroup = {
  id: 'foodie',
  title: 'Foodie',
  items: [
    { id: 'foodie-tagebuch', label: 'Tagebuch', href: '' },
    { id: 'foodie-tag', label: 'Tag planen', href: 'tag' },
    { id: 'foodie-woche', label: 'Wochenplan', href: 'woche' },
    { id: 'foodie-einkauf', label: 'Einkaufsliste', href: 'einkauf' },
    { id: 'foodie-kuehlschrank', label: 'Kühlschrank', href: 'kuehlschrank' },
    { id: 'foodie-rezepte', label: 'Rezepte', href: 'rezepte' },
    { id: 'foodie-profile', label: 'Profile', href: 'profile' },
    { id: 'foodie-wohnungen', label: 'Wohnungen', href: 'wohnungen' },
    { id: 'foodie-personen', label: 'Personen', href: 'personen' },
  ],
}

const ENGLISH_LABELS: Record<string, string> = {
  'foodie-tagebuch': 'Diary',
  'foodie-tag': 'Plan a day',
  'foodie-woche': 'Week plan',
  'foodie-einkauf': 'Shopping list',
  'foodie-kuehlschrank': 'Fridge',
  'foodie-rezepte': 'Recipes',
  'foodie-profile': 'Profiles',
  'foodie-wohnungen': 'Flats',
  'foodie-personen': 'People',
}

/** The group in each language, with the same ids and hrefs. */
export const navGroups: Record<SubsystemLanguage, SubsystemNavGroup> = {
  de: navGroup,
  en: {
    ...navGroup,
    title: 'Foodie',
    items: navGroup.items.map((item) => ({ ...item, label: ENGLISH_LABELS[item.id] })),
  },
}

/** The whole package, for a shell that takes the exports as one value. */
export const foodieUi: SubsystemUiPackage = { navGroup, navGroups, routes }
