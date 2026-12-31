import { useId } from 'react'
import { useTexts } from '../language'
import { LABELS, PERSON_COLOURS } from './labels'

type Props = { legend: string; value: string; busy?: boolean; onPick: (hex: string) => void }

/** Radio group over the fixed colours. Each choice is named, so it does not depend on the swatch. */
export function ColourChoice({ legend, value, busy, onPick }: Props) {
  const group = useId()
  const labels = useTexts(LABELS)
  return (
    <fieldset className="ernaehrung-planer-choices" aria-busy={busy || undefined}>
      <legend>{legend}</legend>
      {PERSON_COLOURS.map((colour) => (
        <label key={colour.hex}>
          <input
            type="radio"
            name={group}
            value={colour.hex}
            checked={value.toLowerCase() === colour.hex}
            aria-disabled={busy || undefined}
            onChange={() => onPick(colour.hex)}
          />
          <Swatch colour={colour.hex} />
          {labels.colour[colour.key]}
        </label>
      ))}
    </fieldset>
  )
}

export function Swatch({ colour }: { colour: string }) {
  return <span className="ernaehrung-planer-swatch" style={{ background: colour }} aria-hidden="true" />
}
