import { Btn } from '@rbe/orgme-ui'
import { useEffect, useState } from 'react'
import type { DayDetail, Meal } from '../../shared/types'
import { MEAL_TYPES } from './labels'
import { emptyMeal, mealsToStore } from './mealDraft'
import { MealSlot } from './MealSlot'
import { usePlanner } from './page'
import { SaveProblem } from './parts'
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
  // null: nothing is edited, and the page shows what the server holds.
  const [draft, setDraft] = useState<Meal[] | null>(null)
  const [saved, setSaved] = useState(false)
  const meals = draft ?? day.meals
  useLeaveWarning(draft !== null)

  function edit(next: Meal[]) {
    setDraft(next)
    setSaved(false)
  }

  async function store() {
    const sent = draft
    const ok = await save.run(async () => {
      await api.setMealPlan(day.date, day.flatId, { meals: mealsToStore(meals) })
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
          excluded={day.mergedProfile.excludedIngredients}
          fridge={day.fridgeIngredients}
          onAdd={() => edit([...meals, emptyMeal(type, day.presentPersonIds[0])])}
          onChange={(changed) => edit(meals.map((meal) => (meal.id === changed.id ? changed : meal)))}
          onRemove={(removed) => edit(meals.filter((meal) => meal.id !== removed.id))}
        />
      ))}
      <SaveProblem save={save} />
      <div className="ernaehrung-planer-row">
        <Btn disabled={save.pending} onClick={() => void store()}>
          {save.pending ? 'Speichern …' : 'Speichern'}
        </Btn>
        {saved && draft === null && <span role="status">Gespeichert.</span>}
      </div>
    </>
  )
}
