// The UI package of the diary and the food planner (docs/adr/ADR-0010.md rule 5, rule 9 of the
// contract of rbe/orgme-contract). OrgMe imports "ernaehrung/ui". The
// consumer provides react, react-dom, @rbe/orgme-contract, and
// @rbe/orgme-ui. The package loads the colour variables of @rbe/orgme-ui.
// The fonts come with "@rbe/orgme-ui/styles.css" of the consumer.
import type { SubsystemNavGroup, SubsystemRoute, SubsystemUiPackage } from '@rbe/orgme-contract'
import { DiaryPage } from '../DiaryPage'
import { DayPage } from '../planer/DayPage'
import { FlatsPage } from '../planer/FlatsPage'
import { PersonsPage } from '../planer/PersonsPage'
import { ProfilesPage } from '../planer/ProfilesPage'
import { RecipePage } from '../planer/RecipePage'
import { RecipesPage } from '../planer/RecipesPage'
import { SetupPage } from '../planer/SetupPage'
import { ShoppingPage } from '../planer/ShoppingPage'
import { SuggestPage } from '../planer/SuggestPage'
import { WeekPage } from '../planer/WeekPage'
import '@rbe/orgme-ui/tokens.css'
import '../styles.css'

export type { DiaryPageProps } from '../DiaryPage'
export { DayPage, DiaryPage, FlatsPage, PersonsPage, ProfilesPage, RecipePage, RecipesPage, SetupPage }
export { ShoppingPage, SuggestPage, WeekPage }

/** The pages of the diary and of the food planner. */
export const routes: SubsystemRoute[] = [
  { path: '', Page: DiaryPage },
  { path: 'woche', Page: WeekPage },
  { path: 'tag', Page: DayPage },
  { path: 'einkauf', Page: ShoppingPage },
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
  id: 'ernaehrung',
  title: 'Ernährung',
  items: [
    { id: 'ernaehrung-tagebuch', label: 'Tagebuch', href: '' },
    { id: 'ernaehrung-woche', label: 'Wochenplan', href: 'woche' },
    { id: 'ernaehrung-einkauf', label: 'Einkaufsliste', href: 'einkauf' },
    { id: 'ernaehrung-rezepte', label: 'Rezepte', href: 'rezepte' },
    { id: 'ernaehrung-profile', label: 'Profile', href: 'profile' },
    { id: 'ernaehrung-wohnungen', label: 'Wohnungen', href: 'wohnungen' },
    { id: 'ernaehrung-personen', label: 'Personen', href: 'personen' },
  ],
}

/** The whole package, for a shell that takes the exports as one value. */
export const ernaehrungUi: SubsystemUiPackage = { navGroup, routes }
