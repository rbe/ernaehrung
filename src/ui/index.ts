// The UI package of the diary (docs/adr/ADR-0010.md rule 5, rule 9 of the
// contract of rbe/orgme-contract). OrgMe imports "ernaehrung/ui". The
// consumer provides react, react-dom, @rbe/orgme-contract, and
// @rbe/orgme-ui. The package loads the colour variables of @rbe/orgme-ui.
// The fonts come with "@rbe/orgme-ui/styles.css" of the consumer.
import type { SubsystemNavGroup, SubsystemRoute, SubsystemUiPackage } from '@rbe/orgme-contract'
import { DiaryPage } from '../DiaryPage'
import '@rbe/orgme-ui/tokens.css'
import '../styles.css'

export type { DiaryPageProps } from '../DiaryPage'
export { DiaryPage }

/** The pages of the diary. */
export const routes: SubsystemRoute[] = [{ path: '', Page: DiaryPage }]

/** The group of the diary in the sidebar. Each href is relative to the mount place, as each route path is. */
export const navGroup: SubsystemNavGroup = {
  id: 'ernaehrung',
  title: 'Ernährung',
  items: [{ id: 'ernaehrung-tagebuch', label: 'Tagebuch', href: '' }],
}

/** The whole package, for a shell that takes the exports as one value. */
export const ernaehrungUi: SubsystemUiPackage = { navGroup, routes }
