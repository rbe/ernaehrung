import { TEXTS } from './controls.texts'
import { diaryWord } from './diaryWords'
import { useLanguage, useTexts } from './language'

type SegProps = {
  options: string[]
  value: string
  onChange: (value: string) => void
  /** Tapping the active option again clears it. */
  optional?: boolean
  label: string
  /** The text of an option that is not a word of the diary. */
  show?: (option: string) => string
}

export function Seg({ options, value, onChange, optional = true, label, show }: SegProps) {
  const language = useLanguage()
  return (
    <div className="ui-chips" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o}
          type="button"
          className="ui-chip"
          aria-pressed={value === o}
          onClick={() => onChange(value === o && optional ? '' : o)}
        >
          {show ? show(o) : diaryWord(o, language)}
        </button>
      ))}
    </div>
  )
}

type MultiProps = {
  items: [string, string][]
  values: string[]
  onChange: (values: string[]) => void
  label: string
}

export function MultiSeg({ items, values, onChange, label }: MultiProps) {
  const language = useLanguage()
  return (
    <div className="ui-chips" role="group" aria-label={label}>
      {items.map(([key, text]) => {
        const on = values.includes(key)
        return (
          <button
            key={key}
            type="button"
            className="ui-chip"
            aria-pressed={on}
            onClick={() => onChange(on ? values.filter((v) => v !== key) : [...values, key])}
          >
            {diaryWord(text, language)}
          </button>
        )
      })}
    </div>
  )
}

type ScaleProps = {
  value: number | null
  onChange: (value: number | null) => void
  label: string
}

export function Scale({ value, onChange, label }: ScaleProps) {
  const { levels } = useTexts(TEXTS)
  return (
    <div className="scale" role="group" aria-label={label}>
      {[0, 1, 2, 3].map((v) => (
        <button
          key={v}
          type="button"
          data-v={v}
          title={levels[v]}
          aria-label={`${label}: ${v} ${levels[v]}`}
          aria-pressed={value === v}
          onClick={() => onChange(value === v ? null : v)}
        >
          {v}
        </button>
      ))}
    </div>
  )
}
