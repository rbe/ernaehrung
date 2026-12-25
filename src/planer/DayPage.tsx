import { Card, PageHead } from '@rbe/orgme-ui'
import { useCallback, useState } from 'react'
import type { DayDetail } from '../../shared/types'
import { dayParams } from './dayQuery'
import { KITCHEN_LABEL } from './labels'
import { MealEditor } from './MealEditor'
import { plannerPage, usePlanner, useShell } from './page'
import { BackLink, LoadView, NoDay } from './parts'
import { useLoad } from './useLoad'
import { formatDate } from './weekDates'

function subtitle(day: DayDetail): string {
  const count = day.presentPersonIds.length
  const present = count === 1 ? '1 Person anwesend' : `${count} Personen anwesend`
  return `${present} · Küche: ${KITCHEN_LABEL[day.mergedProfile.kitchenCapability]}`
}

function Day() {
  const [{ date, flatId }] = useState(() => {
    const query = new URLSearchParams(window.location.search)
    return { date: query.get('date') ?? '', flatId: query.get('flatId') ?? '' }
  })
  if (!date || !flatId) return <NoDay text="Kein Tag gewählt." />
  return <ChosenDay date={date} flatId={flatId} />
}

function ChosenDay({ date, flatId }: { date: string; flatId: string }) {
  const api = usePlanner()
  const { askAi } = useShell()
  const load = useLoad(useCallback(() => api.getDay(date, flatId), [api, date, flatId]))
  const day = load.data
  const present = !!day && day.presentPersonIds.length > 0
  return (
    <>
      <BackLink href="woche">Woche</BackLink>
      <PageHead title={`${day?.flatName ?? 'Tag'} · ${formatDate(date)}`} sub={present ? subtitle(day) : undefined} />
      <LoadView load={load}>
        {(loaded) => {
          if (loaded.presentPersonIds.length === 0)
            return <NoDay text="Keine Anwesenheit für diesen Tag und diese Wohnung" />
          return (
            <>
              {loaded.mergedProfile.kitchenCapability === 'none' ? (
                <Card title="Keine Küche verfügbar">
                  <p>Hier sind nur Snacks und Fertiges vorgesehen.</p>
                </Card>
              ) : (
                <p className="ernaehrung-planer-row">
                  <a href={`rezepte?${dayParams({ date, flatId })}`}>Rezept eintragen</a>
                  {askAi && <a href={`vorschlaege?${dayParams({ date, flatId })}`}>Rezept finden</a>}
                </p>
              )}
              <MealEditor day={loaded} onSaved={load.reload} />
            </>
          )
        }}
      </LoadView>
    </>
  )
}

export const DayPage = plannerPage(Day)
