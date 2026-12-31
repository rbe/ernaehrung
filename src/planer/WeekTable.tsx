import type { Flat, Person, Presence } from '../../shared/types'
import { useLanguage, useTexts } from '../language'
import { Swatch } from './ColourChoice'
import { WEEK_TEXTS } from './week.texts'
import { dayHeading, formatDate } from './weekDates'

export type Cell = { person: Person; date: string; presence: Presence | undefined }

type Props = {
  persons: Person[]
  flats: Flat[]
  days: string[]
  cells: Presence[]
  onPick: (cell: Cell) => void
}

export function WeekTable({ persons, flats, days, cells, onPick }: Props) {
  const language = useLanguage()
  const texts = useTexts(WEEK_TEXTS)
  return (
    <div className="ui-scroll">
      <table className="ernaehrung-planer-week" aria-label={texts.table}>
        <thead>
          <tr>
            <th scope="col">{texts.person}</th>
            {days.map((day) => (
              <th scope="col" key={day}>
                {dayHeading(day, language)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {persons.map((person) => (
            <tr key={person.id}>
              <th scope="row">
                <Swatch colour={person.color} />
                {person.name}
              </th>
              {days.map((date) => {
                const presence = cells.find((cell) => cell.personId === person.id && cell.date === date)
                const flat = flats.find((candidate) => candidate.id === presence?.flatId)
                const when = formatDate(date, language)
                const label = flat ? texts.cellAt(person.name, when, flat.name) : texts.cellEmpty(person.name, when)
                return (
                  <td key={date}>
                    <button
                      type="button"
                      className="ernaehrung-planer-cell"
                      aria-label={label}
                      onClick={() => onPick({ person, date, presence })}
                    >
                      {flat ? flat.name : <span aria-hidden="true">·</span>}
                      {flat?.type === 'travel' && <small> {texts.travel}</small>}
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
