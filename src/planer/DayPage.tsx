import { Btn, Card, EmptyState, PageHead } from '@rbe/orgme-ui'
import { useCallback, useMemo, useState } from 'react'
import { ownWordsOf } from '../../shared/ingredients.mjs'
import type { DayDetail, Flat, Person, Presence, ShoppingItem } from '../../shared/types'
import { useLanguage, useTexts } from '../language'
import { dayParams, readDayQuery } from './dayQuery'
import { DAY_TEXTS } from './day.texts'
import { LABELS } from './labels'
import { MealEditor } from './MealEditor'
import { plannerPage, usePlanner } from './page'
import { BackLink, Field, LoadView, SaveProblem } from './parts'
import { isSetUp, SetUpFirst } from './SetUpFirst'
import { useLoad } from './useLoad'
import { usePresence, type PresenceChoice } from './usePresence'
import { useReloadOnReturn } from './useReloadOnReturn'
import { formatDate, shiftDays, todayKey } from './weekDates'

type Choice = {
  date: string
  /** The flat that the person chose, or ''. */
  flatId: string
  /** The flat that the page showed before. It stays when somebody is there on the new day too. */
  before?: string
}

/** The flat to open: the chosen one, else one where somebody is, else the primary one, else the first one. */
function flatToOpen({ date, flatId, before }: Choice, flats: Flat[], cells: Presence[]): Flat | undefined {
  const isOccupied = ({ id }: Flat) => cells.some((cell) => cell.date === date && cell.flatId === id)
  return (
    flats.find((flat) => flat.id === flatId) ??
    flats.find((flat) => flat.id === before && isOccupied(flat)) ??
    flats.find(isOccupied) ??
    flats.find((flat) => flat.isPrimary) ??
    flats[0]
  )
}

function useSubtitle(day: DayDetail | undefined): string | undefined {
  const texts = useTexts(DAY_TEXTS)
  const labels = useTexts(LABELS)
  if (!day || day.presentPersonIds.length === 0) return undefined
  const kitchen = texts.kitchen(labels.kitchen[day.mergedProfile.kitchenCapability])
  return `${texts.present(day.presentPersonIds.length)} · ${kitchen}`
}

function Day() {
  const api = usePlanner()
  const language = useLanguage()
  const texts = useTexts(DAY_TEXTS)
  const [choice, setChoice] = useState<Choice>(() => {
    const { date, flatId } = readDayQuery()
    return { date: date || todayKey(), flatId }
  })
  const load = useLoad(
    useCallback(async () => {
      const [flats, persons, week] = await Promise.all([api.listFlats(), api.listPersons(), api.getWeek(choice.date)])
      const flat = flatToOpen(choice, flats, week.cells)
      const cells = week.cells.filter((cell) => cell.date === choice.date)
      if (!flat || !isSetUp(persons, flats)) return { flats, persons, cells }
      const [day, list] = await Promise.all([api.getDay(choice.date, flat.id), api.getShoppingList(choice.date)])
      const shopping = list.items.filter((item) => item.flatId === flat.id && item.neededByDate === choice.date)
      return { flats, persons, cells, day, shopping }
    }, [api, choice]),
  )
  useReloadOnReturn(load.reload)
  const presence = usePresence(load.reload)
  const day = load.data?.day
  const sub = useSubtitle(day)

  // The address names the day, so that a reload and the button to go back show it again.
  function choose(next: Choice) {
    setChoice(next)
    const { date, flatId } = next
    window.history.replaceState(window.history.state, '', `?${dayParams({ date, flatId })}`)
  }

  return (
    <>
      <BackLink href="woche">{texts.week}</BackLink>
      <PageHead title={`${day?.flatName ?? texts.day} · ${formatDate(choice.date, language)}`} sub={sub}>
        <DayNav date={choice.date} onChange={(date) => choose({ date, flatId: '', before: day?.flatId })} />
      </PageHead>
      <LoadView load={load}>
        {({ flats, persons, cells, day: loaded, shopping }) => {
          if (!loaded) return <SetUpFirst persons={persons} />
          return (
            <>
              <Attendance
                day={loaded}
                flats={flats}
                persons={persons}
                cells={cells}
                onChooseFlat={(flatId) => choose({ date: choice.date, flatId })}
                onChoose={presence.choose}
              />
              <SaveProblem save={presence.save} />
              {loaded.presentPersonIds.length === 0 ? (
                <EmptyState>{texts.nobody}</EmptyState>
              ) : (
                <Meals
                  key={`${loaded.date} ${loaded.flatId}`}
                  day={loaded}
                  flats={flats}
                  shopping={shopping}
                  onSaved={load.reload}
                />
              )}
            </>
          )
        }}
      </LoadView>
    </>
  )
}

function DayNav({ date, onChange }: { date: string; onChange: (date: string) => void }) {
  const texts = useTexts(DAY_TEXTS)
  const today = todayKey()
  return (
    <nav className="foodie-planer-row" aria-label={texts.navigation}>
      <Btn variant="secondary" aria-label={texts.previous} onClick={() => onChange(shiftDays(date, -1))}>
        ‹
      </Btn>
      <Btn variant="secondary" disabled={date === today} onClick={() => onChange(today)}>
        {texts.today}
      </Btn>
      <Btn variant="secondary" aria-label={texts.next} onClick={() => onChange(shiftDays(date, 1))}>
        ›
      </Btn>
    </nav>
  )
}

type AttendanceProps = {
  day: DayDetail
  flats: Flat[]
  persons: Person[]
  /** Who is where on this day. */
  cells: Presence[]
  onChooseFlat: (flatId: string) => void
  onChoose: (choice: PresenceChoice) => void
}

/** The flat, and who is there. */
function Attendance({ day, flats, persons, cells, onChooseFlat, onChoose }: AttendanceProps) {
  const texts = useTexts(DAY_TEXTS)
  const elsewhere = (stored: Presence | undefined) =>
    stored?.flatId === day.flatId ? undefined : flats.find((flat) => flat.id === stored?.flatId)?.name
  return (
    <Card>
      <div className="foodie-planer-stack">
        {flats.length > 1 && (
          <Field label={texts.flat}>
            <select value={day.flatId} onChange={(event) => onChooseFlat(event.target.value)}>
              {flats.map((flat) => (
                <option key={flat.id} value={flat.id}>
                  {flat.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <fieldset className="foodie-planer-choices">
          <legend>{texts.whoIsThere}</legend>
          {persons.map((person) => {
            const stored = cells.find((cell) => cell.personId === person.id)
            const isThere = stored?.flatId === day.flatId
            const other = elsewhere(stored)
            return (
              <label key={person.id}>
                <input
                  type="checkbox"
                  checked={isThere}
                  onChange={() =>
                    onChoose({ date: day.date, personId: person.id, stored, flatId: isThere ? '' : day.flatId })
                  }
                />
                {person.name}
                {other && <span className="ui-sub"> ({texts.isElsewhere(other)})</span>}
              </label>
            )
          })}
        </fieldset>
      </div>
    </Card>
  )
}

type MealsProps = { day: DayDetail; flats: Flat[]; shopping: ShoppingItem[]; onSaved: () => Promise<void> }

function Meals({ day, flats, shopping, onSaved }: MealsProps) {
  const texts = useTexts(DAY_TEXTS)
  const ownWords = useMemo(() => ownWordsOf(day.ownWords ?? []), [day.ownWords])
  const params = dayParams({ date: day.date, flatId: day.flatId })
  return (
    <>
      {day.mergedProfile.kitchenCapability === 'none' ? (
        <Card title={texts.noKitchen}>
          <p>{texts.snacksOnly}</p>
        </Card>
      ) : (
        <p className="foodie-planer-row">
          <a href={`rezepte?${params}`}>{texts.enterRecipe}</a>
          <a href={`vorschlaege?${params}`}>{texts.findRecipe}</a>
        </p>
      )}
      <MealEditor
        day={day}
        marks={{ profile: day.mergedProfile, fridge: day.fridgeIngredients, shopping, ownWords }}
        flatName={(id) => flats.find((flat) => flat.id === id)?.name ?? ''}
        onSaved={onSaved}
      />
    </>
  )
}

export const DayPage = plannerPage(Day)
