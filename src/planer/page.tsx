import type { ShellPerson, SubsystemPageProps } from '@rbe/orgme-contract'
import { createContext, useContext, useMemo, type ComponentType } from 'react'
import { createPlannerApi, type PlannerApi } from './plannerApi'
import './planer.css'

const PlannerContext = createContext<PlannerApi>(createPlannerApi(''))

const ShellPersonsContext = createContext<(() => Promise<ShellPerson[]>) | undefined>(undefined)

/** Reads the persons of the shell, such as OrgMe. Undefined when this program runs on its own. */
export function useShellPersons() {
  return useContext(ShellPersonsContext)
}

export function usePlanner(): PlannerApi {
  return useContext(PlannerContext)
}

/** One page of the package: the API under apiBase and the element that scopes the styles. */
export function plannerPage(Page: ComponentType): ComponentType<SubsystemPageProps> {
  function PlannerPage({ apiBase, persons }: SubsystemPageProps) {
    const api = useMemo(() => createPlannerApi(apiBase), [apiBase])
    return (
      <PlannerContext.Provider value={api}>
        <ShellPersonsContext.Provider value={persons}>
          <div className="ernaehrung-planer">
            <Page />
          </div>
        </ShellPersonsContext.Provider>
      </PlannerContext.Provider>
    )
  }
  return PlannerPage
}
