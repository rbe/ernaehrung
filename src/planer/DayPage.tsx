import { Btn, Card, EmptyState, PageHead } from '@rbe/orgme-ui'
import { useCallback, useMemo, useRef, useState, type RefObject } from 'react'
import { ownWordsOf } from '../../shared/ingredients.mjs'
import type { DayDetail, Flat, Person, Presence, ShoppingItem } from '../../shared/types'
import { useLanguage, useTexts } from '../language'
import { mayLeave, type Autosave } from '../useAutosave'
import { dayParams, readDayQuery } from './dayQuery'
import { DAY_TEXTS } from './day.texts'
import { LABELS } from './labels'
import { MealEditor } from './MealEditor'
import { plannerPage, usePlanner } from './page'
import { ActionBtn, BackLink, Field, LoadView, SaveProblem } from './parts'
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
  // The choice of the flat stays on the page while another day loads, so that it keeps the focus.
  const [flats, setFlats] = useState<Flat[]>([])
  const shown = useRef({ date: '', flatId: '' })
  const editor = useRef<Autosave>(null)
  const load = useLoad(
    useCallback(async () => {
      const [flats, persons, week] = await Promise.all([api.listFlats(), api.listPersons(), api.getWeek(choice.date)])
      setFlats(flats)
      // A flat that the page chose itself stays when its last person leaves.
      const kept = shown.current.date === choice.date ? shown.current.flatId : ''
      const flat = flatToOpen({ ...choice, flatId: choice.flatId || kept }, flats, week.cells)
      const cells = week.cells.filter((cell) => cell.date === choice.date)
      if (!flat || !isSetUp(persons, flats)) return { flats, persons, cells }
      shown.current = { date: choice.date, flatId: flat.id }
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
  async function choose(next: Choice) {
    if (!(await mayLeave(editor))) return
    setChoice(next)
    const { date, flatId } = next
    window.history.replaceState(window.history.state, '', `?${dayParams({ date, flatId })}`)
  }

  // Without anybody there is no editor, so its meals must be stored first.
  async function choosePresence(next: PresenceChoice, { presentPersonIds }: DayDetail) {
    const isLast = !next.flatId && presentPersonIds.length === 1
    if (!isLast || (await mayLeave(editor))) presence.choose(next)
  }

  return (
    <>
      <BackLink href="woche">{texts.week}</BackLink>
      <PageHead title={`${day?.flatName ?? texts.day} · ${formatDate(choice.date, language)}`} sub={sub}>
        <DayNav date={choice.date} onChange={(date) => void choose({ date, flatId: '', before: day?.flatId })} />
      </PageHead>
      {flats.length > 1 && (
        <Field label={texts.flat}>
          <select
            value={day?.flatId ?? (choice.flatId || choice.before)}
            onChange={(event) => void choose({ date: choice.date, flatId: event.target.value })}
          >
            {flats.map((flat) => (
              <option key={flat.id} value={flat.id}>
                {flat.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      <LoadView load={load}>
        {({ persons, cells, day: loaded, shopping }) => {
          if (!loaded) return <SetUpFirst persons={persons} />
          return (
            <>
              <Attendance
                day={loaded}
                flats={flats}
                persons={persons}
                cells={cells}
                onChoose={(next) => void choosePresence(next, loaded)}
              />
              <SaveProblem save={presence.save} onRetry={presence.retry} />
              {loaded.presentPersonIds.length === 0 ? (
                <EmptyState>{texts.nobody}</EmptyState>
              ) : (
                <Meals
                  key={`${loaded.date} ${loaded.flatId}`}
                  day={loaded}
                  flats={flats}
                  shopping={shopping}
                  onSaved={load.reload}
                  saveRef={editor}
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
      <ActionBtn variant="secondary" idle={date === today} onClick={() => onChange(today)}>
        {texts.today}
      </ActionBtn>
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
  onChoose: (choice: PresenceChoice) => void
}

/** Who is there. */
function Attendance({ day, flats, persons, cells, onChoose }: AttendanceProps) {
  const texts = useTexts(DAY_TEXTS)
  const elsewhere = (stored: Presence | undefined) =>
    stored?.flatId === day.flatId ? undefined : flats.find((flat) => flat.id === stored?.flatId)?.name
  return (
    <Card>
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
    </Card>
  )
}

type MealsProps = {
  day: DayDetail
  flats: Flat[]
  shopping: ShoppingItem[]
  onSaved: () => Promise<void>
  saveRef: RefObject<Autosave | null>
}

function Meals({ day, flats, shopping, onSaved, saveRef }: MealsProps) {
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
        saveRef={saveRef}
      />
    </>
  )
}

export const DayPage = plannerPage(Day)
