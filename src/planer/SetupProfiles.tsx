import { EmptyState } from '@rbe/orgme-ui'
import type { FoodProfile, Person } from '../../shared/types'
import { useTexts } from '../language'
import { usePlanner } from './page'
import { Field, SaveProblem } from './parts'
import { SETUP_TEXTS } from './setup.texts'
import { useSave } from './useSave'

type Props = { persons: Person[]; profiles: FoodProfile[]; onSaved: () => Promise<void> }

export function SetupProfiles({ persons, profiles, onSaved }: Props) {
  const api = usePlanner()
  const save = useSave()
  const texts = useTexts(SETUP_TEXTS)

  /** A person holds one profile here: take them out of each other one, then add them to the picked one. */
  async function assign(personId: string, profileId: string) {
    for (const profile of profiles) {
      const holds = profile.assignedTo.includes(personId)
      if (holds === (profile.id === profileId)) continue
      const assignedTo = holds ? profile.assignedTo.filter((id) => id !== personId) : [...profile.assignedTo, personId]
      await api.updateProfile(profile.id, { assignedTo })
    }
  }

  if (persons.length === 0) return <EmptyState>{texts.addPersonFirst}</EmptyState>
  return (
    <>
      {persons.map((person) => (
        <Field key={person.id} label={texts.profileFor(person.name)}>
          <select
            value={profiles.find((profile) => profile.assignedTo.includes(person.id))?.id ?? ''}
            aria-disabled={save.pending || undefined}
            aria-busy={save.pending || undefined}
            onChange={(event) => {
              const profileId = event.target.value
              // Reload also after a failure: a part of the writes can have succeeded.
              void save.run(() => assign(person.id, profileId).finally(onSaved))
            }}
          >
            <option value="">{texts.noProfileChoice}</option>
            {profiles.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.name}
              </option>
            ))}
          </select>
        </Field>
      ))}
      <SaveProblem save={save} />
    </>
  )
}
