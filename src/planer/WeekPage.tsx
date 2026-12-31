import { Card, PageHead } from '@rbe/orgme-ui'
import { useCallback, useEffect, useState } from 'react'
import type { Flat, Onboarding, Person, Trip } from '../../shared/types'
import { useLanguage, useTexts } from '../language'
import { plannerPage, usePlanner } from './page'
import { LoadView } from './parts'
import { PresenceDialog } from './PresenceDialog'
import { useLoad } from './useLoad'
import { formatDate, isoWeekStart, todayKey, weekDays } from './weekDates'
import { WeekNav } from './WeekNav'
import { WeekTable, type Cell } from './WeekTable'
import { WEEK_TEXTS } from './week.texts'

/** Rule 9 of the ADR: only a pending setup of a planner that is not set up. */
function needsSetup(onboarding: Onboarding, persons: Person[], flats: Flat[]): boolean {
  return onboarding.status === 'pending' && (persons.length < 2 || flats.length === 0)
}

function Week() {
  const api = usePlanner()
  const texts = useTexts(WEEK_TEXTS)
  const [weekStart, setWeekStart] = useState(() => isoWeekStart(todayKey()))
  const [picked, setPicked] = useState<Cell | null>(null)
  const base = useLoad(
    useCallback(async () => {
      const [onboarding, persons, flats] = await Promise.all([api.getOnboarding(), api.listPersons(), api.listFlats()])
      return { onboarding, persons, flats }
    }, [api]),
  )
  const week = useLoad(useCallback(() => api.getWeek(weekStart), [api, weekStart]))
  const redirect = !!base.data && needsSetup(base.data.onboarding, base.data.persons, base.data.flats)

  useEffect(() => {
    if (redirect) window.location.replace('einrichtung')
  }, [redirect])

  if (redirect) return null
  return (
    <>
      <PageHead title={texts.title} sub={texts.sub}>
        <WeekNav weekStart={weekStart} onChange={setWeekStart} />
      </PageHead>
      <LoadView load={base}>
        {({ persons, flats }) => {
          if (persons.length === 0)
            return <SetUpFirst text={texts.noPersons} href="personen" label={texts.addPersons} />
          if (flats.length === 0) return <SetUpFirst text={texts.noFlats} href="wohnungen" label={texts.manageFlats} />
          return (
            <LoadView load={week}>
              {(overview) => (
                <>
                  <Trips trips={overview.trips} flats={flats} />
                  <WeekTable
                    persons={persons}
                    flats={flats}
                    days={weekDays(weekStart)}
                    cells={overview.cells}
                    onPick={setPicked}
                  />
                </>
              )}
            </LoadView>
          )
        }}
      </LoadView>
      {picked && base.data && (
        <PresenceDialog cell={picked} flats={base.data.flats} onClose={() => setPicked(null)} onSaved={week.reload} />
      )}
    </>
  )
}

function SetUpFirst({ text, href, label }: { text: string; href: string; label: string }) {
  const texts = useTexts(WEEK_TEXTS)
  return (
    <Card>
      <p>{text}</p>
      <div className="ernaehrung-planer-row">
        <a className="ui-btn ui-btn--primary" href={href}>
          {label}
        </a>
        <a className="ui-btn ui-btn--secondary" href="einrichtung">
          {texts.startSetup}
        </a>
      </div>
    </Card>
  )
}

function Trips({ trips, flats }: { trips: Trip[]; flats: Flat[] }) {
  const language = useLanguage()
  const texts = useTexts(WEEK_TEXTS)
  if (trips.length === 0) return null
  return (
    <ul className="ernaehrung-planer-list" aria-label={texts.trips}>
      {trips.map((trip) => (
        <li key={trip.id} className="ui-note">
          {trip.name ?? texts.trip} — {flats.find((flat) => flat.id === trip.flatId)?.name ?? texts.travelFlat},{' '}
          {formatDate(trip.startDate, language)} – {formatDate(trip.endDate, language)}
        </li>
      ))}
    </ul>
  )
}

export const WeekPage = plannerPage(Week)
