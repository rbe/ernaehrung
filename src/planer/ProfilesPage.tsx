import { Badge, Btn, Card, EmptyState, PageHead } from '@rbe/orgme-ui'
import { Fragment, useCallback, useState } from 'react'
import { ALL_CATEGORIES, allowedGroups } from '../../shared/ingredients.mjs'
import type { FoodProfile, Person } from '../../shared/types'
import { useTexts } from '../language'
import { COMMON } from './common.texts'
import { LABELS } from './labels'
import { OwnWords } from './OwnWords'
import { plannerPage, usePlanner } from './page'
import { ActionBtn, LoadView, SaveProblem } from './parts'
import { ProfileDialog } from './ProfileDialog'
import { PROFILE_TEXTS } from './profiles.texts'
import { useLoad } from './useLoad'
import { useSave } from './useSave'

function Profiles() {
  const api = usePlanner()
  const texts = useTexts(PROFILE_TEXTS)
  const common = useTexts(COMMON)
  const load = useLoad(
    useCallback(async () => {
      const [profiles, persons] = await Promise.all([api.listProfiles(), api.listPersons()])
      return { profiles, persons }
    }, [api]),
  )
  const remove = useSave()
  const [editing, setEditing] = useState<{ profile: FoodProfile | null } | null>(null)

  async function deleteProfile(profile: FoodProfile) {
    if (remove.pending || !window.confirm(texts.confirmDelete(profile.name))) return
    await remove.run(async () => {
      await api.deleteProfile(profile.id)
      await load.reload()
    })
  }

  return (
    <>
      <PageHead title={texts.title} sub={texts.sub}>
        <Btn disabled={!load.data} onClick={() => setEditing({ profile: null })}>
          {texts.newProfile}
        </Btn>
      </PageHead>
      <SaveProblem save={remove} />
      <LoadView load={load}>
        {({ profiles, persons }) =>
          profiles.length === 0 ? (
            <EmptyState>{texts.none}</EmptyState>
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
                          aria-label={common.editNamed(profile.name)}
                          onClick={() => setEditing({ profile })}
                        >
                          {common.edit}
                        </Btn>
                        <ActionBtn
                          variant="ghost"
                          aria-label={common.deleteNamed(profile.name)}
                          busy={remove.pending}
                          onClick={() => void deleteProfile(profile)}
                        >
                          {common.delete}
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
      <OwnWords />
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
  const texts = useTexts(PROFILE_TEXTS)
  const common = useTexts(COMMON)
  const groupLabels = useTexts(LABELS).foodGroup
  const groups = ALL_CATEGORIES.filter((group) => !allowedGroups(profile).includes(group))
  const names = profile.assignedTo.map((id) => persons.find((person) => person.id === id)?.name ?? common.unknown)
  return (
    <div>
      <strong>{profile.name}</strong>
      {profile.description && <p className="ui-sub">{profile.description}</p>}
      {names.length > 0 && <p className="ui-sub">{texts.assigned(names.join(', '))}</p>}
      {profile.excludedIngredients.length > 0 && (
        <p className="ui-sub">
          {texts.excluded}{' '}
          {profile.excludedIngredients.map((item, index) => (
            <Fragment key={index}>
              <Badge tone="bad">{item}</Badge>{' '}
            </Fragment>
          ))}
        </p>
      )}
      {groups.length > 0 && (
        <p className="ui-sub">
          {texts.excludedGroups}{' '}
          {groups.map((group) => (
            <Fragment key={group}>
              <Badge tone="bad">{groupLabels[group]}</Badge>{' '}
            </Fragment>
          ))}
        </p>
      )}
      {profile.cuisinePreferences.length > 0 && (
        <p className="ui-sub">{texts.cuisines(profile.cuisinePreferences.join(', '))}</p>
      )}
    </div>
  )
}

export const ProfilesPage = plannerPage(Profiles)
