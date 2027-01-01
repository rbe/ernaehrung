import { Btn, Card, EmptyState, ErrorState, PageHead } from '@rbe/orgme-ui'
import { useCallback, useRef, useState } from 'react'
import type { Person } from '../../shared/types'
import { ColourChoice, Swatch } from './ColourChoice'
import { useTexts } from '../language'
import { COMMON } from './common.texts'
import { colourName, LABELS } from './labels'
import { plannerPage, usePlanner } from './page'
import { OrgmeChoice } from './OrgmeChoice'
import { OrgmeLink } from './OrgmeLink'
import { ActionBtn, Field, FormDialog, LoadView, SaveProblem } from './parts'
import { PersonAddForm } from './PersonAddForm'
import { PERSON_TEXTS } from './persons.texts'
import { useLoad } from './useLoad'
import { useSave } from './useSave'
import { useShellPersons, type ShellPersonsState } from './useShellPersons'

function Persons() {
  const api = usePlanner()
  const texts = useTexts(PERSON_TEXTS)
  const common = useTexts(COMMON)
  const labels = useTexts(LABELS)
  const load = useLoad(useCallback(() => api.listPersons(), [api]))
  const shell = useShellPersons()
  const remove = useSave()
  const linking = useSave()
  const [editing, setEditing] = useState<Person | null>(null)

  async function deletePerson(person: Person) {
    if (remove.pending || !window.confirm(texts.confirmDelete(person.name))) return
    await remove.run(async () => {
      await api.deletePerson(person.id)
      await load.reload()
    })
  }

  async function link(person: Person, orgmePerson: string | null) {
    await linking.run(async () => {
      await api.updatePerson(person.id, { orgmePerson })
      await load.reload()
    })
  }

  return (
    <>
      <PageHead title={texts.title} sub={texts.sub} />
      {shell.phase === 'failed' && (
        <ErrorState onRetry={shell.reload} retryLabel={common.reload}>
          {texts.shellFailed}
        </ErrorState>
      )}
      <LoadView load={load}>
        {(persons) => (
          <>
            {persons.length === 0 && <EmptyState>{texts.none}</EmptyState>}
            <SaveProblem save={remove} />
            <SaveProblem save={linking} />
            <ul className="foodie-planer-list">
              {persons.map((person) => (
                <li key={person.id}>
                  <Card>
                    <div className="foodie-planer-split">
                      <span>
                        <Swatch colour={person.color} />
                        <strong>{person.name}</strong> · {colourName(person.color, labels)}
                      </span>
                      <span className="foodie-planer-row">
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
                    <OrgmeLink
                      person={person}
                      shell={shell}
                      busy={linking.pending}
                      onLink={(id) => void link(person, id)}
                    />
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
      {editing && (
        <PersonDialog person={editing} shell={shell} onClose={() => setEditing(null)} onSaved={load.reload} />
      )}
    </>
  )
}

type PersonDialogProps = {
  person: Person
  shell: ShellPersonsState
  onClose: () => void
  onSaved: () => Promise<void>
}

function PersonDialog(props: PersonDialogProps) {
  const api = usePlanner()
  const texts = useTexts(PERSON_TEXTS)
  const common = useTexts(COMMON)
  const [name, setName] = useState(props.person.name)
  const [colour, setColour] = useState(props.person.color)
  const linked = props.person.orgmePerson ?? ''
  const [orgmePerson, setOrgmePerson] = useState(linked)

  // Only a changed link goes along, so that a second window keeps its own.
  const sentLink = useRef(linked)

  async function write(fields: { name: string; color: string; link: string }) {
    const { link, ...person } = fields
    await api.updatePerson(props.person.id, {
      ...person,
      ...(link !== sentLink.current && { orgmePerson: link || null }),
    })
    sentLink.current = link
  }

  return (
    <FormDialog
      title={texts.editPerson}
      value={name.trim() ? { name: name.trim(), color: colour, link: orgmePerson } : null}
      invalid={common.nameMissing}
      write={write}
      onSaved={props.onSaved}
      onClose={props.onClose}
    >
      <Field label={texts.name}>
        <input value={name} onChange={(event) => setName(event.target.value)} maxLength={200} required />
      </Field>
      <ColourChoice legend={texts.colour} value={colour} onPick={setColour} />
      <OrgmeChoice shell={props.shell} linked={linked} value={orgmePerson} onPick={setOrgmePerson} />
    </FormDialog>
  )
}

export const PersonsPage = plannerPage(Persons)
