import { Badge, Btn, Card, EmptyState, PageHead } from '@rbe/orgme-ui'
import { Fragment, useCallback, useState } from 'react'
import type { FoodProfile, Person } from '../../shared/types'
import { plannerPage, usePlanner } from './page'
import { ActionBtn, LoadView, SaveProblem } from './parts'
import { ProfileDialog } from './ProfileDialog'
import { useLoad } from './useLoad'
import { useSave } from './useSave'

function Profiles() {
  const api = usePlanner()
  const load = useLoad(
    useCallback(async () => {
      const [profiles, persons] = await Promise.all([api.listProfiles(), api.listPersons()])
      return { profiles, persons }
    }, [api]),
  )
  const remove = useSave()
  const [editing, setEditing] = useState<{ profile: FoodProfile | null } | null>(null)

  async function deleteProfile(profile: FoodProfile) {
    if (
      remove.pending ||
      !window.confirm(`Profil „${profile.name}“ löschen? Das kann nicht rückgängig gemacht werden.`)
    )
      return
    await remove.run(async () => {
      await api.deleteProfile(profile.id)
      await load.reload()
    })
  }

  return (
    <>
      <PageHead title="Ernährungsprofile" sub="Ein Profil sagt, was eine Person isst und was nicht.">
        <Btn disabled={!load.data} onClick={() => setEditing({ profile: null })}>
          Neues Profil
        </Btn>
      </PageHead>
      <SaveProblem save={remove} />
      <LoadView load={load}>
        {({ profiles, persons }) =>
          profiles.length === 0 ? (
            <EmptyState>Noch keine Profile angelegt. Lege eines mit „Neues Profil“ an.</EmptyState>
          ) : (
            <ul className="ernaehrung-planer-list">
              {profiles.map((profile) => (
                <li key={profile.id}>
                  <Card>
                    <div className="ernaehrung-planer-split">
                      <ProfileSummary profile={profile} persons={persons} />
                      <span className="ernaehrung-planer-row">
                        <Btn
                          variant="secondary"
                          aria-label={`${profile.name} bearbeiten`}
                          onClick={() => setEditing({ profile })}
                        >
                          Bearbeiten
                        </Btn>
                        <ActionBtn
                          variant="ghost"
                          aria-label={`${profile.name} löschen`}
                          busy={remove.pending}
                          onClick={() => void deleteProfile(profile)}
                        >
                          Löschen
                        </ActionBtn>
                      </span>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )
        }
      </LoadView>
      {editing && load.data && (
        <ProfileDialog
          profile={editing.profile}
          persons={load.data.persons}
          onClose={() => setEditing(null)}
          onSaved={load.reload}
        />
      )}
    </>
  )
}

function ProfileSummary({ profile, persons }: { profile: FoodProfile; persons: Person[] }) {
  const names = profile.assignedTo.map((id) => persons.find((person) => person.id === id)?.name ?? 'Unbekannt')
  return (
    <div>
      <strong>{profile.name}</strong>
      {profile.description && <p className="ui-sub">{profile.description}</p>}
      {names.length > 0 && <p className="ui-sub">Zugewiesen: {names.join(', ')}</p>}
      {profile.excludedIngredients.length > 0 && (
        <p className="ui-sub">
          Ausgeschlossen:{' '}
          {profile.excludedIngredients.map((item, index) => (
            <Fragment key={index}>
              <Badge tone="bad">{item}</Badge>{' '}
            </Fragment>
          ))}
        </p>
      )}
      {profile.cuisinePreferences.length > 0 && (
        <p className="ui-sub">Küchen: {profile.cuisinePreferences.join(', ')}</p>
      )}
    </div>
  )
}

export const ProfilesPage = plannerPage(Profiles)
