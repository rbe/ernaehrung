import { Btn, Card, EmptyState, PageHead } from '@rbe/orgme-ui'
import { useCallback, useState } from 'react'
import type { Person } from '../../shared/types'
import { ColourChoice, Swatch } from './ColourChoice'
import { useTexts } from '../language'
import { COMMON } from './common.texts'
import { colourName, LABELS } from './labels'
import { plannerPage, usePlanner } from './page'
import { ActionBtn, Field, FormDialog, LoadView, SaveProblem } from './parts'
import { PersonAddForm } from './PersonAddForm'
import { PERSON_TEXTS } from './persons.texts'
import { useLoad } from './useLoad'
import { useSave } from './useSave'

function Persons() {
  const api = usePlanner()
  const texts = useTexts(PERSON_TEXTS)
  const common = useTexts(COMMON)
  const labels = useTexts(LABELS)
  const load = useLoad(useCallback(() => api.listPersons(), [api]))
  const remove = useSave()
  const [editing, setEditing] = useState<Person | null>(null)

  async function deletePerson(person: Person) {
    if (remove.pending || !window.confirm(texts.confirmDelete(person.name))) return
    await remove.run(async () => {
      await api.deletePerson(person.id)
      await load.reload()
    })
  }

  return (
    <>
      <PageHead title={texts.title} sub={texts.sub} />
      <LoadView load={load}>
        {(persons) => (
          <>
            {persons.length === 0 && <EmptyState>{texts.none}</EmptyState>}
            <SaveProblem save={remove} />
            <ul className="ernaehrung-planer-list">
              {persons.map((person) => (
                <li key={person.id}>
                  <Card>
                    <div className="ernaehrung-planer-split">
                      <span>
                        <Swatch colour={person.color} />
                        <strong>{person.name}</strong> · {colourName(person.color, labels)}
                      </span>
                      <span className="ernaehrung-planer-row">
                        <Btn
                          variant="secondary"
                          aria-label={common.editNamed(person.name)}
                          onClick={() => setEditing(person)}
                        >
                          {common.edit}
                        </Btn>
                        <ActionBtn
                          variant="ghost"
                          aria-label={common.deleteNamed(person.name)}
                          busy={remove.pending}
                          onClick={() => void deletePerson(person)}
                        >
                          {common.delete}
                        </ActionBtn>
                      </span>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
            <Card title={texts.addCard}>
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
  const texts = useTexts(PERSON_TEXTS)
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
      title={texts.editPerson}
      save={save}
      submitDisabled={!name.trim()}
      onClose={props.onClose}
      onSubmit={() => void submit()}
    >
      <Field label={texts.name}>
        <input value={name} onChange={(event) => setName(event.target.value)} maxLength={200} required />
      </Field>
      <ColourChoice legend={texts.colour} value={colour} onPick={setColour} />
    </FormDialog>
  )
}

export const PersonsPage = plannerPage(Persons)
