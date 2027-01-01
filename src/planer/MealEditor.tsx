import { useEffect, useRef, useState, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import type { DayDetail, Meal } from '../../shared/types'
import { SaveState } from '../SaveState'
import { useAutosave, type Autosave } from '../useAutosave'
import { MEAL_TYPES } from './labels'
import { emptyMeal, mealsToStore, mergedMeals, sameMeals, type MarkSources } from './mealDraft'
import { MealSlot } from './MealSlot'
import { usePlanner } from './page'

type Props = {
  day: DayDetail
  marks: MarkSources
  flatName: (id: string) => string
  onSaved: () => Promise<void>
  /** Lets the page ask whether the editor may go. */
  saveRef: RefObject<Autosave | null>
}

/** The meals of one day and one flat. A new day or flat needs a new editor. */
export function MealEditor({ day, marks, flatName, onSaved, saveRef }: Props) {
  const api = usePlanner()
  const { date, flatId } = day
  const [meals, setMeals] = useState(day.meals)
  // What the server held when this page last read or wrote the meals.
  const [stored, setStored] = useState(day.meals)
  const base = useRef(day.meals)

  function takeStored(mine: Meal[], theirs: Meal[]) {
    base.current = theirs
    setStored(theirs)
    setMeals((now) => mergedMeals(mine, now, theirs))
  }

  // Another page or window can have planned a meal since.
  useEffect(() => {
    if (!sameMeals(base.current, day.meals)) takeStored(base.current, day.meals)
  }, [day.meals])

  async function write(mine: Meal[]) {
    if (sameMeals(mine, base.current)) return
    const theirs = (await api.getDay(date, flatId)).meals
    const plan = await api.setMealPlan(date, flatId, { meals: mergedMeals(base.current, mine, theirs) })
    // At once, so that the next write starts from the merged meals.
    flushSync(() => takeStored(mine, plan.meals))
    await onSaved()
  }

  const save = useAutosave(mealsToStore(meals, stored), write, {
    leave: (mine) => api.setMealPlan(date, flatId, { meals: mine }),
    ref: saveRef,
  })

  return (
    <div className="foodie-planer-stack" onBlur={save.onBlur}>
      {MEAL_TYPES.map((type) => (
        <MealSlot
          key={type}
          type={type}
          meals={meals.filter((meal) => meal.type === type)}
          stored={stored}
          marks={marks}
          flatName={flatName}
          onAdd={() => setMeals([...meals, emptyMeal(type, day.presentPersonIds[0])])}
          onChange={(changed) => setMeals(meals.map((meal) => (meal.id === changed.id ? changed : meal)))}
          onRemove={(removed) => setMeals(meals.filter((meal) => meal.id !== removed.id))}
        />
      ))}
      <SaveState save={save} onUndo={() => setMeals(stored)} />
    </div>
  )
}
