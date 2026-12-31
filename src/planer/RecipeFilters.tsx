import { useTexts } from '../language'
import { COMMON } from './common.texts'
import { LABELS } from './labels'
import { wholeNumber } from './numbers'
import { Field } from './parts'
import type { RecipeFilter } from './recipeFilter'
import { RECIPE_TEXTS } from './recipes.texts'

export function RecipeFilters({ filter, onChange }: { filter: RecipeFilter; onChange: (next: RecipeFilter) => void }) {
  const texts = useTexts(RECIPE_TEXTS)
  const labels = useTexts(LABELS)
  const common = useTexts(COMMON)
  const change = (patch: Partial<RecipeFilter>) => onChange({ ...filter, ...patch })
  const maxPrepInvalid = filter.maxPrep.trim() !== '' && wholeNumber(filter.maxPrep, 1440) === undefined
  return (
    <section className="ernaehrung-planer-filters" aria-label={texts.filters}>
      <Field label={texts.source}>
        <select value={filter.source} onChange={(event) => change({ source: event.target.value })}>
          <option value="">{texts.allSources}</option>
          {Object.entries(labels.source).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label={texts.compatibility}>
        <select value={filter.compatibility} onChange={(event) => change({ compatibility: event.target.value })}>
          <option value="">{texts.all}</option>
          {Object.entries(labels.compatibility).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label={texts.search}>
        <input value={filter.search} onChange={(event) => change({ search: event.target.value })} />
      </Field>
      <div>
        <Field label={texts.maxPrep}>
          <input
            inputMode="numeric"
            value={filter.maxPrep}
            onChange={(event) => change({ maxPrep: event.target.value })}
          />
        </Field>
        {maxPrepInvalid && <p className="ernaehrung-planer-problem">{common.wholeNumber(1440)}</p>}
      </div>
    </section>
  )
}
