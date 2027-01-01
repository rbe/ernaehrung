import type { Person } from '../../shared/types'
import { useTexts } from '../language'
import { ActionBtn } from './parts'
import { PERSON_TEXTS } from './persons.texts'
import { nameKey, type LabelledPerson, type ShellPersonsState } from './useShellPersons'

type Props = {
  person: Person
  shell: ShellPersonsState
  busy: boolean
  /** Stores the id of a person of OrgMe, or removes the link with null. */
  onLink: (id: string | null) => void
}

/** The person of OrgMe of one person. An equal name is only suggested: the owner makes the link. */
export function OrgmeLink({ person, shell, busy, onLink }: Props) {
  const texts = useTexts(PERSON_TEXTS)
  if (shell.phase !== 'loaded') return null
  const { name, orgmePerson } = person
  if (orgmePerson) {
    const target = shell.persons.find(({ id }) => id === orgmePerson)
    return (
      <LinkRows
        rows={[{ id: null, target, text: target ? texts.linkedTo : texts.linkedDeleted, label: texts.unlink(name) }]}
        action={texts.unlinkShort}
        busy={busy}
        onLink={onLink}
      />
    )
  }
  const same = shell.persons.filter((other) => nameKey(other.name) === nameKey(name))
  return (
    <LinkRows
      rows={same.map((target) => ({
        id: target.id,
        target,
        text: texts.sameName,
        label: texts.link(name, target.label),
      }))}
      action={texts.linkShort}
      busy={busy}
      onLink={onLink}
    />
  )
}

type Row = { id: string | null; target?: LabelledPerson; text: string; label: string }

// The key is the place of the row, so that the button, and the focus on it, stays when a link is made or removed.
function LinkRows(props: { rows: Row[]; action: string; busy: boolean; onLink: Props['onLink'] }) {
  return props.rows.map(({ id, target, text, label }, place) => (
    <div key={place} className="ernaehrung-planer-row">
      <span>
        {text} {target && <a href={target.href}>{target.label}</a>}
      </span>
      <ActionBtn variant="secondary" busy={props.busy} aria-label={label} onClick={() => props.onLink(id)}>
        {props.action}
      </ActionBtn>
    </div>
  ))
}
