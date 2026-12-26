import { EmptyState } from '@rbe/orgme-ui'
import type { FoodProfile, Person } from '../../shared/types'
import { usePlanner } from './page'
import { Field, SaveProblem } from './parts'
import { useSave } from './useSave'

type Props = { persons: Person[]; profiles: FoodProfile[]; onSaved: () => Promise<void> }

export function SetupProfiles({ persons, profiles, onSaved }: Props) {
  const api = usePlanner()
  const save = useSave()

  /** A person holds one profile here: take them out of each other one, then add them to the picked one. */
  async function assign(personId: string, profileId: string) {
    for (const profile of profiles) {
      const holds = profile.assignedTo.includes(personId)
      if (holds === (profile.id === profileId)) continue
      const assignedTo = holds ? profile.assignedTo.filter((id) => id !== personId) : [...profile.assignedTo, personId]
      await api.updateProfile(profile.id, { assignedTo })
    }
  }

  if (persons.length === 0) return <EmptyState>Lege zuerst im Schritt „Personen“ mindestens eine Person an.</EmptyState>
  return (
    <>
      {persons.map((person) => (
        <Field key={person.id} label={`Profil für ${person.name}`}>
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
            <option value="">Kein Profil</option>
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
