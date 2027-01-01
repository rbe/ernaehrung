import type { ShellPerson } from '@rbe/orgme-contract'
import { useId, useState } from 'react'
import type { Person } from '../../shared/types'
import { useTexts } from '../language'
import { usePlanner } from './page'
import { ActionBtn, Field, LoadView, SaveProblem } from './parts'
import { useLoad } from './useLoad'
import { PERSON_TEXTS } from './persons.texts'
import { useSave } from './useSave'
import { nameKey } from './useShellPersons'

const SHOWN = 12

/** A name of the shell. `id` is missing when two persons of the shell have this name. */
export type Proposal = { name: string; id?: string }

/** The names of the shell that the planner does not have, each once and in the order of the alphabet. */
export function proposals(known: ShellPerson[], persons: Person[]): Proposal[] {
  const taken = new Set(persons.map(({ name }) => nameKey(name)))
  const linked = new Set(persons.flatMap(({ orgmePerson }) => orgmePerson ?? []))
  const found = new Map<string, Proposal>()
  for (const { id, name } of known) {
    const key = nameKey(name)
    if (!key || taken.has(key) || linked.has(id)) continue
    const unique = known.filter((other) => nameKey(other.name) === key).length === 1
    found.set(key, { name: name.trim(), ...(unique && { id }) })
  }
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name, 'de'))
}

type Props = { read: () => Promise<ShellPerson[]>; persons: Person[]; onAdded: () => Promise<void> }

/** Offers the persons of OrgMe. The planner stores its own copy of a name, and the link, only when the owner picks it. */
export function ShellPersons({ read, persons, onAdded }: Props) {
  const headingId = useId()
  const load = useLoad(read)
  const texts = useTexts(PERSON_TEXTS)
  return (
    <section aria-labelledby={headingId} className="ernaehrung-planer-stack">
      <h3 id={headingId} className="ui-section-title">
        {texts.fromShell}
      </h3>
      <LoadView load={load}>{(known) => <Proposals offers={proposals(known, persons)} onAdded={onAdded} />}</LoadView>
    </section>
  )
}

function Proposals({ offers, onAdded }: { offers: Proposal[]; onAdded: () => Promise<void> }) {
  const api = usePlanner()
  const save = useSave()
  const texts = useTexts(PERSON_TEXTS)
  const [search, setSearch] = useState('')
  const found = offers.filter(({ name }) => nameKey(name).includes(nameKey(search)))

  async function add({ name, id }: Proposal) {
    await save.run(async () => {
      await api.createPerson({ name, ...(id && { orgmePerson: id }) })
      await onAdded()
    })
  }

  if (offers.length === 0) return <p className="ui-sub">{texts.noMore}</p>
  return (
    <>
      {offers.length > SHOWN && (
        <Field label={texts.search}>
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
        </Field>
      )}
      <div className="ernaehrung-planer-row">
        {found.slice(0, SHOWN).map((offer) => (
          <ActionBtn
            key={offer.name}
            variant="secondary"
            busy={save.pending}
            aria-label={texts.take(offer.name)}
            onClick={() => void add(offer)}
          >
            + {offer.name}
          </ActionBtn>
        ))}
      </div>
      {found.length === 0 && <p className="ui-sub">{texts.noneFound}</p>}
      {found.length > SHOWN && <p className="ui-sub">{texts.more(found.length - SHOWN)}</p>}
      <SaveProblem save={save} />
    </>
  )
}
