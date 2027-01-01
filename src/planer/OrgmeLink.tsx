import type { ShellPerson } from '@rbe/orgme-contract'
import type { Person } from '../../shared/types'
import { useTexts } from '../language'
import { ActionBtn } from './parts'
import { PERSON_TEXTS } from './persons.texts'
import { nameKey, type ShellPersonsState } from './useShellPersons'

type Props = {
  person: Person
  shell: ShellPersonsState
  busy: boolean
  /** Stores the id of a person of OrgMe, or removes the link with null. */
  onLink: (id: string | null) => void
}

/** The person of OrgMe of one person. An equal name is only suggested: the owner makes the link. */
export function OrgmeLink({ person, shell, busy, onLink }: Props) {
  if (shell.phase !== 'loaded') return null
  if (person.orgmePerson) {
    const target = shell.persons.find(({ id }) => id === person.orgmePerson)
    return <Linked name={person.name} target={target} busy={busy} onRemove={() => onLink(null)} />
  }
  return shell.persons
    .filter(({ name }) => nameKey(name) === nameKey(person.name))
    .map((same) => (
      <Suggestion key={same.id} name={person.name} same={same} busy={busy} onLink={() => onLink(same.id)} />
    ))
}

function Linked(props: { name: string; target?: ShellPerson; busy: boolean; onRemove: () => void }) {
  const texts = useTexts(PERSON_TEXTS)
  const { target } = props
  return (
    <div className="ernaehrung-planer-row">
      <span>{target ? <ShellLink before={texts.linkedTo} person={target} /> : texts.linkedDeleted}</span>
      <ActionBtn variant="ghost" busy={props.busy} aria-label={texts.unlink(props.name)} onClick={props.onRemove}>
        {texts.unlinkShort}
      </ActionBtn>
    </div>
  )
}

function Suggestion(props: { name: string; same: ShellPerson; busy: boolean; onLink: () => void }) {
  const texts = useTexts(PERSON_TEXTS)
  const { name, same } = props
  return (
    <div className="ernaehrung-planer-row">
      <span>
        <ShellLink before={texts.sameName} person={same} />
      </span>
      <ActionBtn variant="secondary" busy={props.busy} aria-label={texts.link(name, same.name)} onClick={props.onLink}>
        {texts.linkShort}
      </ActionBtn>
    </div>
  )
}

function ShellLink({ before, person }: { before: string; person: ShellPerson }) {
  return (
    <>
      {before} <a href={person.href}>{person.name}</a>
    </>
  )
}
