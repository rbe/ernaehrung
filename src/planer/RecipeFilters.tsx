import { SOURCE_LABEL } from './labels'
import { Field } from './parts'
import { COMPATIBILITY_LABEL, type RecipeFilter } from './recipeFilter'

export function RecipeFilters({ filter, onChange }: { filter: RecipeFilter; onChange: (next: RecipeFilter) => void }) {
  const change = (patch: Partial<RecipeFilter>) => onChange({ ...filter, ...patch })
  return (
    <section className="ernaehrung-planer-filters" aria-label="Rezeptfilter">
      <Field label="Quelle">
        <select value={filter.source} onChange={(event) => change({ source: event.target.value })}>
          <option value="">Alle Quellen</option>
          {Object.entries(SOURCE_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Kompatibilität">
        <select value={filter.compatibility} onChange={(event) => change({ compatibility: event.target.value })}>
          <option value="">Alle</option>
          {Object.entries(COMPATIBILITY_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Suche nach Titel oder Tag">
        <input value={filter.search} onChange={(event) => change({ search: event.target.value })} />
      </Field>
      <Field label="Max. Vorbereitungszeit (Min.)">
        <input
          inputMode="numeric"
          value={filter.maxPrep}
          onChange={(event) => change({ maxPrep: event.target.value })}
        />
      </Field>
    </section>
  )
}
