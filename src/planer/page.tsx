import type { SubsystemPageProps } from '@rbe/orgme-contract'
import { createContext, useContext, useMemo, type ComponentType } from 'react'
import { createPlannerApi, type PlannerApi } from './plannerApi'
import './design.css'
import './planer.css'

const PlannerContext = createContext<PlannerApi>(createPlannerApi(''))

/** What a shell such as OrgMe gives the pages. Both are undefined when this program runs on its own. */
type ShellOffers = Pick<SubsystemPageProps, 'persons' | 'askAi'>

const ShellContext = createContext<ShellOffers>({})

export function useShell(): ShellOffers {
  return useContext(ShellContext)
}

export function usePlanner(): PlannerApi {
  return useContext(PlannerContext)
}

/** One page of the package: the API under apiBase and the element that scopes the styles. */
export function plannerPage(Page: ComponentType): ComponentType<SubsystemPageProps> {
  function PlannerPage({ apiBase, persons, askAi }: SubsystemPageProps) {
    const api = useMemo(() => createPlannerApi(apiBase), [apiBase])
    const shell = useMemo(() => ({ persons, askAi }), [persons, askAi])
    return (
      <PlannerContext.Provider value={api}>
        <ShellContext.Provider value={shell}>
          <div className="ernaehrung-planer">
            <Page />
          </div>
        </ShellContext.Provider>
      </PlannerContext.Provider>
    )
  }
  return PlannerPage
}
