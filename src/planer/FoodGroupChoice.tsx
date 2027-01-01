import { useId } from 'react'
import { ALL_CATEGORIES } from '../../shared/ingredients.mjs'
import type { FoodCategory } from '../../shared/types'
import { useTexts } from '../language'
import { LABELS } from './labels'

type Props = {
  legend: string
  chosen: FoodCategory[]
  onChange: (groups: FoodCategory[]) => void
  /** Why the choice cannot be saved. */
  problem?: string
}

/** One checkbox for each food group. */
export function FoodGroupChoice({ legend, chosen, onChange, problem }: Props) {
  const labels = useTexts(LABELS).foodGroup
  const problemId = useId()
  const toggle = (group: FoodCategory) =>
    onChange(chosen.includes(group) ? chosen.filter((other) => other !== group) : [...chosen, group])
  return (
    <fieldset className="ernaehrung-planer-choices" aria-describedby={problem ? problemId : undefined}>
      <legend>{legend}</legend>
      {ALL_CATEGORIES.map((group) => (
        <label key={group}>
          <input type="checkbox" checked={chosen.includes(group)} onChange={() => toggle(group)} />
          {labels[group]}
        </label>
      ))}
      {problem && (
        <p id={problemId} className="ernaehrung-planer-problem" role="alert">
          {problem}
        </p>
      )}
    </fieldset>
  )
}
