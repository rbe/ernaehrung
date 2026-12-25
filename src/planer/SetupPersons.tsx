import { EmptyState } from '@rbe/orgme-ui'
import type { Person } from '../../shared/types'
import { ColourChoice } from './ColourChoice'
import { usePlanner, useShellPersons } from './page'
import { SaveProblem } from './parts'
import { PersonAddForm } from './PersonAddForm'
import { ShellPersons } from './ShellPersons'
import { useSave } from './useSave'

export function SetupPersons({ persons, onSaved }: { persons: Person[]; onSaved: () => Promise<void> }) {
  const api = usePlanner()
  const readShellPersons = useShellPersons()
  const recolour = useSave()
  return (
    <>
      {persons.length === 0 && <EmptyState>Noch keine Person angelegt.</EmptyState>}
      {persons.map((person) => (
        <ColourChoice
          key={person.id}
          legend={`Farbe für ${person.name}`}
          value={person.color}
          disabled={recolour.pending}
          onPick={(color) =>
            void recolour.run(async () => {
              await api.updatePerson(person.id, { color })
              await onSaved()
            })
          }
        />
      ))}
      <SaveProblem save={recolour} />
      {persons.length < 2 && (
        <p className="ui-note">
          Der Planer ist auf zwei Personen ausgelegt. Du kannst trotzdem weitermachen und später ergänzen.
        </p>
      )}
      {readShellPersons && <ShellPersons read={readShellPersons} persons={persons} onAdded={onSaved} />}
      <PersonAddForm onAdded={onSaved} />
    </>
  )
}
