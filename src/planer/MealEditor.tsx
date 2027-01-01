import { useEffect, useMemo, useState } from 'react'
import { ownWordsOf } from '../../shared/ingredients.mjs'
import type { DayDetail, Meal } from '../../shared/types'
import { useTexts } from '../language'
import { COMMON } from './common.texts'
import { DAY_TEXTS } from './day.texts'
import { MEAL_TYPES } from './labels'
import { emptyMeal, mealsToStore } from './mealDraft'
import { MealSlot } from './MealSlot'
import { usePlanner } from './page'
import { ActionBtn, SaveProblem } from './parts'
import { useSave } from './useSave'

function useLeaveWarning(unsaved: boolean) {
  useEffect(() => {
    if (!unsaved) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsaved])
}

export function MealEditor({ day, onSaved }: { day: DayDetail; onSaved: () => Promise<void> }) {
  const api = usePlanner()
  const save = useSave()
  const texts = useTexts(DAY_TEXTS)
  const common = useTexts(COMMON)
  // null: nothing is edited, and the page shows what the server holds.
  const [draft, setDraft] = useState<Meal[] | null>(null)
  const [saved, setSaved] = useState(false)
  // The meals of the last write. They hold until a reload succeeds, which gives a new day.
  const [written, setWritten] = useState<{ day: DayDetail; meals: Meal[] } | null>(null)
  const meals = draft ?? (written?.day === day ? written.meals : day.meals)
  const ownWords = useMemo(() => ownWordsOf(day.ownWords ?? []), [day.ownWords])
  useLeaveWarning(draft !== null)

  function edit(next: Meal[]) {
    setDraft(next)
    setSaved(false)
  }

  async function store() {
    const sent = draft
    const ok = await save.run(async () => {
      const plan = await api.setMealPlan(day.date, day.flatId, { meals: mealsToStore(meals) })
      setWritten({ day, meals: plan.meals })
      await onSaved()
    })
    if (!ok) return
    // What the person typed while the write ran stays unsaved.
    setDraft((now) => (now === sent ? null : now))
    setSaved(true)
  }

  return (
    <>
      {MEAL_TYPES.map((type) => (
        <MealSlot
          key={type}
          type={type}
          meals={meals.filter((meal) => meal.type === type)}
          profile={day.mergedProfile}
          fridge={day.fridgeIngredients}
          ownWords={ownWords}
          onAdd={() => edit([...meals, emptyMeal(type, day.presentPersonIds[0])])}
          onChange={(changed) => edit(meals.map((meal) => (meal.id === changed.id ? changed : meal)))}
          onRemove={(removed) => edit(meals.filter((meal) => meal.id !== removed.id))}
        />
      ))}
      <SaveProblem save={save} />
      <div className="ernaehrung-planer-row">
        <ActionBtn busy={save.pending} idle={draft === null} onClick={() => void store()}>
          {save.pending ? common.saving : common.save}
        </ActionBtn>
        {saved && draft === null && <span role="status">{texts.saved}</span>}
      </div>
    </>
  )
}
