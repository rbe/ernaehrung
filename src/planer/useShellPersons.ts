import type { ShellPerson } from '@rbe/orgme-contract'
import { useShell } from './page'
import { useLoad } from './useLoad'

/** The persons of OrgMe. `alone` is this program without OrgMe. A failed load is not an empty list. */
export type ShellPersonsState =
  | { phase: 'alone' | 'loading' }
  | { phase: 'failed'; reload: () => void }
  | { phase: 'loaded'; persons: LabelledPerson[] }

/** Two persons of OrgMe can have one name. The label then has a number. */
export type LabelledPerson = ShellPerson & { label: string }

const nobody = async (): Promise<ShellPerson[]> => []

export function useShellPersons(): ShellPersonsState {
  const { persons: read } = useShell()
  const load = useLoad(read ?? nobody)
  if (!read) return { phase: 'alone' }
  if (load.data) return { phase: 'loaded', persons: labelled(load.data) }
  if (load.error !== undefined) return { phase: 'failed', reload: () => void load.reload() }
  return { phase: 'loading' }
}

/** The form of a name in which two names are equal: without case and without more than one space. */
export const nameKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase()

function labelled(persons: ShellPerson[]): LabelledPerson[] {
  return persons.map((person, index) => {
    const same = ({ name }: ShellPerson) => nameKey(name) === nameKey(person.name)
    if (persons.filter(same).length === 1) return { ...person, label: person.name }
    return { ...person, label: `${person.name} (${persons.slice(0, index + 1).filter(same).length})` }
  })
}
