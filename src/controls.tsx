type SegProps = {
  options: string[]
  value: string
  onChange: (value: string) => void
  /** Tapping the active option again clears it. */
  optional?: boolean
  label: string
}

export function Seg({ options, value, onChange, optional = true, label }: SegProps) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o}
          type="button"
          aria-pressed={value === o}
          onClick={() => onChange(value === o && optional ? '' : o)}
        >
          {o}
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
  return (
    <div className="seg" role="group" aria-label={label}>
      {items.map(([key, text]) => {
        const on = values.includes(key)
        return (
          <button
            key={key}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? values.filter((v) => v !== key) : [...values, key])}
          >
            {text}
          </button>
        )
      })}
    </div>
  )
}

const LEVELS = ['keine', 'leicht', 'mittel', 'stark']

type ScaleProps = {
  value: number | null
  onChange: (value: number | null) => void
  label: string
}

export function Scale({ value, onChange, label }: ScaleProps) {
  return (
    <div className="scale" role="group" aria-label={label}>
      {[0, 1, 2, 3].map((v) => (
        <button
          key={v}
          type="button"
          data-v={v}
          title={LEVELS[v]}
          aria-label={`${label}: ${v} ${LEVELS[v]}`}
          aria-pressed={value === v}
          onClick={() => onChange(value === v ? null : v)}
        >
          {v}
        </button>
      ))}
    </div>
  )
}
