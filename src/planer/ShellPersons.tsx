import type { ShellPerson } from '@rbe/orgme-contract'
import { useId, useState } from 'react'
import type { Person } from '../../shared/types'
import { useTexts } from '../language'
import { usePlanner } from './page'
import { ActionBtn, Field, LoadView, SaveProblem } from './parts'
import { useLoad } from './useLoad'
import { PERSON_TEXTS } from './persons.texts'
import { useSave } from './useSave'

const SHOWN = 12

const normalize = (name: string) => name.trim().toLowerCase()

/** The names of the shell that the planner does not have, each once and in the order of the alphabet. */
export function proposedNames(known: ShellPerson[], persons: Person[]): string[] {
  const taken = new Set(persons.map((person) => normalize(person.name)))
  const names = new Map<string, string>()
  for (const { name } of known) {
    const key = normalize(name)
    if (key && !taken.has(key) && !names.has(key)) names.set(key, name.trim())
  }
  return [...names.values()].sort((a, b) => a.localeCompare(b, 'de'))
}

type Props = { read: () => Promise<ShellPerson[]>; persons: Person[]; onAdded: () => Promise<void> }

/** Offers the persons of OrgMe. The planner stores its own copy of a name only when the owner picks it. */
export function ShellPersons({ read, persons, onAdded }: Props) {
  const headingId = useId()
  const load = useLoad(read)
  const texts = useTexts(PERSON_TEXTS)
  return (
    <section aria-labelledby={headingId} className="ernaehrung-planer-stack">
      <h3 id={headingId} className="ui-section-title">
        {texts.fromShell}
      </h3>
      <LoadView load={load}>
        {(known) => <Proposals names={proposedNames(known, persons)} onAdded={onAdded} />}
      </LoadView>
    </section>
  )
}

function Proposals({ names, onAdded }: { names: string[]; onAdded: () => Promise<void> }) {
  const api = usePlanner()
  const save = useSave()
  const texts = useTexts(PERSON_TEXTS)
  const [search, setSearch] = useState('')
  const found = names.filter((name) => normalize(name).includes(normalize(search)))

  async function add(name: string) {
    await save.run(async () => {
      await api.createPerson({ name })
      await onAdded()
    })
  }

  if (names.length === 0) return <p className="ui-sub">{texts.noMore}</p>
  return (
    <>
      {names.length > SHOWN && (
        <Field label={texts.search}>
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
        </Field>
      )}
      <div className="ernaehrung-planer-row">
        {found.slice(0, SHOWN).map((name) => (
          <ActionBtn
            key={name}
            variant="secondary"
            busy={save.pending}
            aria-label={texts.take(name)}
            onClick={() => void add(name)}
          >
            + {name}
          </ActionBtn>
        ))}
      </div>
      {found.length === 0 && <p className="ui-sub">{texts.noneFound}</p>}
      {found.length > SHOWN && <p className="ui-sub">{texts.more(found.length - SHOWN)}</p>}
      <SaveProblem save={save} />
    </>
  )
}
