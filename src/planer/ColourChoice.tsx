import { useId } from 'react'
import { PERSON_COLOURS } from './labels'

type Props = { legend: string; value: string; disabled?: boolean; onPick: (hex: string) => void }

/** Radio group over the fixed colours. Each choice is named, so it does not depend on the swatch. */
export function ColourChoice({ legend, value, disabled, onPick }: Props) {
  const group = useId()
  return (
    <fieldset className="ernaehrung-planer-choices">
      <legend>{legend}</legend>
      {PERSON_COLOURS.map((colour) => (
        <label key={colour.hex}>
          <input
            type="radio"
            name={group}
            value={colour.hex}
            checked={value.toLowerCase() === colour.hex}
            disabled={disabled}
            onChange={() => onPick(colour.hex)}
          />
          <Swatch colour={colour.hex} />
          {colour.name}
        </label>
      ))}
    </fieldset>
  )
}

export function Swatch({ colour }: { colour: string }) {
  return <span className="ernaehrung-planer-swatch" style={{ background: colour }} aria-hidden="true" />
}
