import { useId, useState } from 'react'
import { ALL_CATEGORIES, allowedGroups } from '../../shared/ingredients.mjs'
import type { FoodCategory, FoodProfile, Person } from '../../shared/types'
import { useTexts } from '../language'
import { COMMON } from './common.texts'
import { LABELS } from './labels'
import { wholeNumber } from './numbers'
import { usePlanner } from './page'
import { Field, FormDialog } from './parts'
import { PROFILE_TEXTS } from './profiles.texts'
import { useSave } from './useSave'

/** 'Rotes Fleisch, Lachs,' as ['Rotes Fleisch', 'Lachs']. */
function splitList(text: string): string[] {
  return text
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

const excludedGroupsOf = (profile: FoodProfile) =>
  ALL_CATEGORIES.filter((group) => !allowedGroups(profile).includes(group))

type Props = {
  /** null creates a profile. */
  profile: FoodProfile | null
  persons: Person[]
  onClose: () => void
  onSaved: () => Promise<void>
}

export function ProfileDialog({ profile, persons, onClose, onSaved }: Props) {
  const api = usePlanner()
  const save = useSave()
  const texts = useTexts(PROFILE_TEXTS)
  const common = useTexts(COMMON)
  const [name, setName] = useState(profile?.name ?? '')
  const [description, setDescription] = useState(profile?.description ?? '')
  // The list fields keep what the person typed and are split only on blur and on save. Splitting on each
  // key and showing the joined result dropped every comma and space the moment it was typed.
  const [excluded, setExcluded] = useState((profile?.excludedIngredients ?? []).join(', '))
  const [cuisines, setCuisines] = useState((profile?.cuisinePreferences ?? []).join(', '))
  const [complexity, setComplexity] = useState(profile?.complexityRange ?? 2)
  const [maxPrep, setMaxPrep] = useState(String(profile?.maxPrepTimeMins ?? ''))
  const [assignedTo, setAssignedTo] = useState(profile?.assignedTo ?? [])
  const [groups, setGroups] = useState(() => (profile ? excludedGroupsOf(profile) : []))
  const groupsInvalid = groups.length === ALL_CATEGORIES.length
  const maxPrepTimeMins = maxPrep.trim() === '' ? null : wholeNumber(maxPrep, 1440)
  const maxPrepInvalid = maxPrepTimeMins === undefined

  function toggle(personId: string) {
    setAssignedTo((ids) => (ids.includes(personId) ? ids.filter((id) => id !== personId) : [...ids, personId]))
  }

  async function submit() {
    // From the raw text: Enter submits without a blur.
    const fields = {
      name: name.trim(),
      description,
      excludedIngredients: splitList(excluded),
      // An empty list allows each group.
      allowedCategories: groups.length === 0 ? [] : ALL_CATEGORIES.filter((group) => !groups.includes(group)),
      cuisinePreferences: splitList(cuisines),
      complexityRange: complexity,
      maxPrepTimeMins,
      assignedTo,
    }
    const saved = await save.run(async () => {
      await (profile ? api.updateProfile(profile.id, fields) : api.createProfile(fields))
      await onSaved()
    })
    if (saved) onClose()
  }

  return (
    <FormDialog
      title={profile ? texts.editProfile : texts.newProfile}
      save={save}
      submitDisabled={!name.trim() || maxPrepInvalid || groupsInvalid}
      onClose={onClose}
      onSubmit={() => void submit()}
    >
      <Field label={texts.name}>
        <input value={name} onChange={(event) => setName(event.target.value)} maxLength={200} required />
      </Field>
      <Field label={texts.description}>
        <textarea rows={2} value={description} onChange={(event) => setDescription(event.target.value)} />
      </Field>
      <Field label={texts.excludedField}>
        <input
          value={excluded}
          onChange={(event) => setExcluded(event.target.value)}
          onBlur={() => setExcluded(splitList(excluded).join(', '))}
        />
      </Field>
      <FoodGroups excluded={groups} onChange={setGroups} invalid={groupsInvalid} />
      <p className="ui-sub">{texts.howItIsFound}</p>
      <Field label={texts.cuisinesField}>
        <input
          value={cuisines}
          onChange={(event) => setCuisines(event.target.value)}
          onBlur={() => setCuisines(splitList(cuisines).join(', '))}
        />
      </Field>
      <Field label={texts.complexity}>
        <select value={complexity} onChange={(event) => setComplexity(Number(event.target.value) as 1 | 2 | 3)}>
          <option value={1}>1</option>
          <option value={2}>2</option>
          <option value={3}>3</option>
        </select>
      </Field>
      <Field label={texts.maxPrep}>
        <input inputMode="numeric" value={maxPrep} onChange={(event) => setMaxPrep(event.target.value)} />
      </Field>
      {maxPrepInvalid && <p className="ernaehrung-planer-problem">{common.wholeNumber(1440)}</p>}
      {persons.length > 0 && (
        <fieldset className="ernaehrung-planer-choices">
          <legend>{texts.assignedTo}</legend>
          {persons.map((person) => (
            <label key={person.id}>
              <input type="checkbox" checked={assignedTo.includes(person.id)} onChange={() => toggle(person.id)} />
              {person.name}
            </label>
          ))}
        </fieldset>
      )}
    </FormDialog>
  )
}

type GroupsProps = { excluded: FoodCategory[]; onChange: (groups: FoodCategory[]) => void; invalid: boolean }

function FoodGroups({ excluded, onChange, invalid }: GroupsProps) {
  const texts = useTexts(PROFILE_TEXTS)
  const labels = useTexts(LABELS).foodGroup
  const problemId = useId()
  const toggle = (group: FoodCategory) =>
    onChange(excluded.includes(group) ? excluded.filter((other) => other !== group) : [...excluded, group])
  return (
    <fieldset className="ernaehrung-planer-choices" aria-describedby={invalid ? problemId : undefined}>
      <legend>{texts.excludedGroupsField}</legend>
      {ALL_CATEGORIES.map((group) => (
        <label key={group}>
          <input type="checkbox" checked={excluded.includes(group)} onChange={() => toggle(group)} />
          {labels[group]}
        </label>
      ))}
      {invalid && (
        <p id={problemId} className="ernaehrung-planer-problem" role="alert">
          {texts.allGroupsExcluded}
        </p>
      )}
    </fieldset>
  )
}
