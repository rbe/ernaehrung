import type { Flat, Person, Presence } from '../../shared/types'
import { useLanguage, useTexts } from '../language'
import { Swatch } from './ColourChoice'
import { dayParams } from './dayQuery'
import type { PresenceChoice } from './usePresence'
import { WEEK_TEXTS } from './week.texts'
import { dayHeading, formatDate } from './weekDates'

type Props = {
  persons: Person[]
  flats: Flat[]
  days: string[]
  cells: Presence[]
  onChoose: (choice: PresenceChoice) => void
}

export function WeekTable({ persons, flats, days, cells, onChoose }: Props) {
  const language = useLanguage()
  const texts = useTexts(WEEK_TEXTS)
  return (
    <div className="ui-scroll">
      <table className="foodie-planer-week" aria-label={texts.table}>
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
          <tr>
            <th scope="row">{texts.meals}</th>
            {days.map((date) => (
              <td key={date}>
                <DayLinks date={date} flats={flats} cells={cells} />
              </td>
            ))}
          </tr>
          {persons.map((person) => (
            <tr key={person.id}>
              <th scope="row">
                <Swatch colour={person.color} />
                {person.name}
              </th>
              {days.map((date) => (
                <td key={date}>
                  <PresenceSelect
                    label={texts.cell(person.name, formatDate(date, language))}
                    flats={flats}
                    presence={cells.find((cell) => cell.personId === person.id && cell.date === date)}
                    onPick={(stored, flatId) => onChoose({ date, personId: person.id, stored, flatId })}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

type SelectProps = {
  label: string
  flats: Flat[]
  presence: Presence | undefined
  onPick: (stored: Presence | undefined, flatId: string) => void
}

function PresenceSelect({ label, flats, presence, onPick }: SelectProps) {
  const texts = useTexts(WEEK_TEXTS)
  const nameOf = (flat: Flat) => (flat.type === 'travel' ? texts.travelTo(flat.name) : flat.name)
  // A flat that no longer exists counts as no entry.
  const chosen = flats.find((flat) => flat.id === presence?.flatId)
  return (
    <div className="foodie-planer-cell">
      {/* A select cuts a long name off. This text wraps, and the select lies over it. */}
      <span aria-hidden="true">{chosen ? nameOf(chosen) : texts.nowhere}</span>
      <select aria-label={label} value={chosen?.id ?? ''} onChange={(event) => onPick(presence, event.target.value)}>
        <option value="">{texts.nowhere}</option>
        {flats.map((flat) => (
          <option key={flat.id} value={flat.id}>
            {nameOf(flat)}
          </option>
        ))}
      </select>
    </div>
  )
}

/** One link for each flat where somebody is, or one link for a day without anybody. */
function DayLinks({ date, flats, cells }: { date: string; flats: Flat[]; cells: Presence[] }) {
  const language = useLanguage()
  const texts = useTexts(WEEK_TEXTS)
  const when = formatDate(date, language)
  const occupied = flats.filter((flat) => cells.some((cell) => cell.date === date && cell.flatId === flat.id))
  if (occupied.length === 0) {
    return (
      <a
        className="foodie-planer-daylink"
        href={`tag?${dayParams({ date, flatId: '' })}`}
        aria-label={texts.planDay(when)}
      >
        {texts.plan}
      </a>
    )
  }
  return occupied.map((flat) => (
    <a
      key={flat.id}
      className="foodie-planer-daylink"
      href={`tag?${dayParams({ date, flatId: flat.id })}`}
      aria-label={texts.planDayAt(when, flat.name)}
    >
      {occupied.length > 1 ? flat.name : texts.plan}
    </a>
  ))
}
