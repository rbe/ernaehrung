import { Card, PageHead } from '@rbe/orgme-ui'
import { useCallback, useState } from 'react'
import type { DayDetail } from '../../shared/types'
import { useLanguage, useTexts } from '../language'
import { dayParams } from './dayQuery'
import { COMMON } from './common.texts'
import { DAY_TEXTS } from './day.texts'
import { LABELS } from './labels'
import { MealEditor } from './MealEditor'
import { plannerPage, usePlanner } from './page'
import { BackLink, LoadView, NoDay } from './parts'
import { useLoad } from './useLoad'
import { formatDate } from './weekDates'

function useSubtitle(day: DayDetail | undefined): string | undefined {
  const texts = useTexts(DAY_TEXTS)
  const labels = useTexts(LABELS)
  if (!day || day.presentPersonIds.length === 0) return undefined
  const kitchen = texts.kitchen(labels.kitchen[day.mergedProfile.kitchenCapability])
  return `${texts.present(day.presentPersonIds.length)} · ${kitchen}`
}

function Day() {
  const common = useTexts(COMMON)
  const [{ date, flatId }] = useState(() => {
    const query = new URLSearchParams(window.location.search)
    return { date: query.get('date') ?? '', flatId: query.get('flatId') ?? '' }
  })
  if (!date || !flatId) return <NoDay text={common.noDayChosen} />
  return <ChosenDay date={date} flatId={flatId} />
}

function ChosenDay({ date, flatId }: { date: string; flatId: string }) {
  const api = usePlanner()
  const load = useLoad(useCallback(() => api.getDay(date, flatId), [api, date, flatId]))
  const day = load.data
  const language = useLanguage()
  const texts = useTexts(DAY_TEXTS)
  const sub = useSubtitle(day)
  return (
    <>
      <BackLink href="woche">{texts.week}</BackLink>
      <PageHead title={`${day?.flatName ?? texts.day} · ${formatDate(date, language)}`} sub={sub} />
      <LoadView load={load}>
        {(loaded) => {
          if (loaded.presentPersonIds.length === 0) return <NoDay text={texts.nobody} />
          return (
            <>
              {loaded.mergedProfile.kitchenCapability === 'none' ? (
                <Card title={texts.noKitchen}>
                  <p>{texts.snacksOnly}</p>
                </Card>
              ) : (
                <p className="ernaehrung-planer-row">
                  <a href={`rezepte?${dayParams({ date, flatId })}`}>{texts.enterRecipe}</a>
                  <a href={`vorschlaege?${dayParams({ date, flatId })}`}>{texts.findRecipe}</a>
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
