import { EmptyState } from '@rbe/orgme-ui'
import type { Person } from '../../shared/types'
import { useTexts } from '../language'
import { ColourChoice } from './ColourChoice'
import { usePlanner, useShell } from './page'
import { SaveProblem } from './parts'
import { PersonAddForm } from './PersonAddForm'
import { SETUP_TEXTS } from './setup.texts'
import { ShellPersons } from './ShellPersons'
import { useSave } from './useSave'

export function SetupPersons({ persons, onSaved }: { persons: Person[]; onSaved: () => Promise<void> }) {
  const api = usePlanner()
  const { persons: readShellPersons } = useShell()
  const recolour = useSave()
  const texts = useTexts(SETUP_TEXTS)
  return (
    <>
      {persons.length === 0 && <EmptyState>{texts.noPersons}</EmptyState>}
      {persons.map((person) => (
        <ColourChoice
          key={person.id}
          legend={texts.colourFor(person.name)}
          value={person.color}
          busy={recolour.pending}
          onPick={(color) =>
            void recolour.run(async () => {
              await api.updatePerson(person.id, { color })
              await onSaved()
            })
          }
        />
      ))}
      <SaveProblem save={recolour} />
      {persons.length < 2 && <p className="ui-note">{texts.twoPersons}</p>}
      {readShellPersons && <ShellPersons read={readShellPersons} persons={persons} onAdded={onSaved} />}
      <PersonAddForm onAdded={onSaved} />
    </>
  )
}
