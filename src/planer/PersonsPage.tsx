import { Btn, Card, EmptyState, PageHead } from '@rbe/orgme-ui'
import { useCallback, useState } from 'react'
import type { Person } from '../../shared/types'
import { ColourChoice, Swatch } from './ColourChoice'
import { colourName } from './labels'
import { plannerPage, usePlanner } from './page'
import { ActionBtn, Field, FormDialog, LoadView, SaveProblem } from './parts'
import { PersonAddForm } from './PersonAddForm'
import { useLoad } from './useLoad'
import { useSave } from './useSave'

function Persons() {
  const api = usePlanner()
  const load = useLoad(useCallback(() => api.listPersons(), [api]))
  const remove = useSave()
  const [editing, setEditing] = useState<Person | null>(null)

  async function deletePerson(person: Person) {
    const question = `„${person.name}“ löschen? Auch die Anwesenheiten, Abstimmungen und Zuordnungen dieser Person werden gelöscht.`
    if (remove.pending || !window.confirm(question)) return
    await remove.run(async () => {
      await api.deletePerson(person.id)
      await load.reload()
    })
  }

  return (
    <>
      <PageHead title="Personen" sub="Wer mitisst und mitplant." />
      <LoadView load={load}>
        {(persons) => (
          <>
            {persons.length === 0 && <EmptyState>Noch keine Person angelegt. Lege unten die erste an.</EmptyState>}
            <SaveProblem save={remove} />
            <ul className="ernaehrung-planer-list">
              {persons.map((person) => (
                <li key={person.id}>
                  <Card>
                    <div className="ernaehrung-planer-split">
                      <span>
                        <Swatch colour={person.color} />
                        <strong>{person.name}</strong> · {colourName(person.color)}
                      </span>
                      <span className="ernaehrung-planer-row">
                        <Btn
                          variant="secondary"
                          aria-label={`${person.name} bearbeiten`}
                          onClick={() => setEditing(person)}
                        >
                          Bearbeiten
                        </Btn>
                        <ActionBtn
                          variant="ghost"
                          aria-label={`${person.name} löschen`}
                          busy={remove.pending}
                          onClick={() => void deletePerson(person)}
                        >
                          Löschen
                        </ActionBtn>
                      </span>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
            <Card title="Person anlegen">
              <PersonAddForm onAdded={load.reload} />
            </Card>
          </>
        )}
      </LoadView>
      {editing && <PersonDialog person={editing} onClose={() => setEditing(null)} onSaved={load.reload} />}
    </>
  )
}

function PersonDialog(props: { person: Person; onClose: () => void; onSaved: () => Promise<void> }) {
  const api = usePlanner()
  const save = useSave()
  const [name, setName] = useState(props.person.name)
  const [colour, setColour] = useState(props.person.color)

  async function submit() {
    const saved = await save.run(async () => {
      await api.updatePerson(props.person.id, { name: name.trim(), color: colour })
      await props.onSaved()
    })
    if (saved) props.onClose()
  }

  return (
    <FormDialog
      title="Person bearbeiten"
      save={save}
      submitDisabled={!name.trim()}
      onClose={props.onClose}
      onSubmit={() => void submit()}
    >
      <Field label="Name">
        <input value={name} onChange={(event) => setName(event.target.value)} maxLength={200} required />
      </Field>
      <ColourChoice legend="Farbe" value={colour} onPick={setColour} />
    </FormDialog>
  )
}

export const PersonsPage = plannerPage(Persons)
