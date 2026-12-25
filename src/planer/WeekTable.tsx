import type { Flat, Person, Presence } from '../../shared/types'
import { Swatch } from './ColourChoice'
import { dayLabel, formatDate } from './weekDates'

export type Cell = { person: Person; date: string; presence: Presence | undefined }

type Props = {
  persons: Person[]
  flats: Flat[]
  days: string[]
  cells: Presence[]
  onPick: (cell: Cell) => void
}

export function WeekTable({ persons, flats, days, cells, onPick }: Props) {
  return (
    <div className="ui-scroll">
      <table className="ernaehrung-planer-week" aria-label="Anwesenheit nach Person und Tag">
        <thead>
          <tr>
            <th scope="col">Person</th>
            {days.map((day) => (
              <th scope="col" key={day}>
                {dayLabel(day)} {day.slice(8)}.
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
                const where = flat ? `bei ${flat.name}` : 'ohne Eintrag'
                return (
                  <td key={date}>
                    <button
                      type="button"
                      className="ernaehrung-planer-cell"
                      aria-label={`${person.name} am ${formatDate(date)} ${where}`}
                      onClick={() => onPick({ person, date, presence })}
                    >
                      {flat ? flat.name : <span aria-hidden="true">·</span>}
                      {flat?.type === 'travel' && <small> (Reise)</small>}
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
