import { useTexts } from '../language'
import { Field } from './parts'
import { PERSON_TEXTS } from './persons.texts'
import type { ShellPersonsState } from './useShellPersons'

type Props = {
  shell: ShellPersonsState
  /** The stored link, or an empty text. */
  linked: string
  value: string
  onPick: (id: string) => void
}

/** The choice of any person of OrgMe. It is there only when the persons of OrgMe loaded. */
export function OrgmeChoice({ shell, linked, value, onPick }: Props) {
  const texts = useTexts(PERSON_TEXTS)
  if (shell.phase !== 'loaded') return null
  const deleted = linked && !shell.persons.some(({ id }) => id === linked)
  return (
    <Field label={texts.orgmePerson}>
      <select value={value} onChange={(event) => onPick(event.target.value)}>
        <option value="">{texts.nobody}</option>
        {deleted && <option value={linked}>{texts.deletedOption}</option>}
        {shell.persons.map(({ id, label }) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </select>
    </Field>
  )
}
