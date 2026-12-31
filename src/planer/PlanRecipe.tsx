import { Card } from '@rbe/orgme-ui'
import { useCallback, useState } from 'react'
import type { Flat, MealType, Recipe } from '../../shared/types'
import { readDayQuery } from './dayQuery'
import { useTexts } from '../language'
import { LABELS, MEAL_TYPES } from './labels'
import { usePlanner } from './page'
import { ActionBtn, Field, LoadView, SaveProblem } from './parts'
import { RECIPE_TEXTS } from './recipes.texts'
import { useLoad } from './useLoad'
import { useSave } from './useSave'

type Props = { recipe: Recipe; flats: Flat[]; onPlanned: () => Promise<void> }

export function PlanRecipe({ recipe, flats, onPlanned }: Props) {
  const api = usePlanner()
  const save = useSave()
  const texts = useTexts(RECIPE_TEXTS)
  const labels = useTexts(LABELS)
  const [query] = useState(() => readDayQuery())
  const [date, setDate] = useState(query.date)
  const [flatId, setFlatId] = useState(() => (flats.some((flat) => flat.id === query.flatId) ? query.flatId : ''))
  const [type, setType] = useState<MealType>(query.mealType ?? 'dinner')
  const [planned, setPlanned] = useState(false)

  function choose(change: () => void) {
    change()
    setPlanned(false)
  }

  async function plan() {
    const ok = await save.run(async () => {
      setPlanned(false)
      await api.planRecipe(date, flatId, { recipeId: recipe.id, type })
      await onPlanned()
    })
    if (ok) setPlanned(true)
  }

  return (
    <Card title={texts.addToPlan}>
      <div className="ernaehrung-planer-filters">
        <Field label={texts.date}>
          <input type="date" value={date} onChange={(event) => choose(() => setDate(event.target.value))} />
        </Field>
        <Field label={texts.flat}>
          <select value={flatId} onChange={(event) => choose(() => setFlatId(event.target.value))}>
            <option value="">{texts.chooseFlat}</option>
            {flats.map((flat) => (
              <option key={flat.id} value={flat.id}>
                {flat.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label={texts.meal}>
          <select value={type} onChange={(event) => choose(() => setType(event.target.value as MealType))}>
            {MEAL_TYPES.map((mealType) => (
              <option key={mealType} value={mealType}>
                {labels.mealType[mealType]}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {date && flatId && <Agreement recipe={recipe} date={date} flatId={flatId} />}
      <SaveProblem save={save} />
      <div className="ernaehrung-planer-row">
        <ActionBtn busy={save.pending} disabled={!date || !flatId} onClick={() => void plan()}>
          {texts.plan}
        </ActionBtn>
        {planned && <span role="status">{texts.planned}</span>}
      </div>
    </Card>
  )
}

/** Says whether everybody who is there on that day likes the recipe. */
function Agreement({ recipe, date, flatId }: { recipe: Recipe; date: string; flatId: string }) {
  const api = usePlanner()
  const texts = useTexts(RECIPE_TEXTS)
  const load = useLoad(useCallback(() => api.getDay(date, flatId), [api, date, flatId]))
  return (
    <LoadView load={load}>
      {({ presentPersonIds }) => {
        if (presentPersonIds.length === 0) return <p className="ui-note">{texts.nobodyThere}</p>
        const agreed = presentPersonIds.every((id) => recipe.likes.includes(id))
        return <p className="ui-note">{agreed ? texts.agreed : texts.notAgreed}</p>
      }}
    </LoadView>
  )
}
