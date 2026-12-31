import { Btn } from '@rbe/orgme-ui'
import { useLanguage, useTexts } from '../language'
import { isoWeekStart, shiftWeek, todayKey, weekRangeLabel } from './weekDates'
import { WEEK_TEXTS } from './week.texts'

export function WeekNav({ weekStart, onChange }: { weekStart: string; onChange: (weekStart: string) => void }) {
  const language = useLanguage()
  const texts = useTexts(WEEK_TEXTS)
  const currentWeek = isoWeekStart(todayKey())
  return (
    <nav className="ernaehrung-planer-row" aria-label={texts.navigation}>
      <Btn variant="secondary" aria-label={texts.previous} onClick={() => onChange(shiftWeek(weekStart, -1))}>
        ‹
      </Btn>
      <Btn variant="secondary" disabled={weekStart === currentWeek} onClick={() => onChange(currentWeek)}>
        {texts.today}
      </Btn>
      <Btn variant="secondary" aria-label={texts.next} onClick={() => onChange(shiftWeek(weekStart, 1))}>
        ›
      </Btn>
      <strong>{weekRangeLabel(weekStart, language)}</strong>
    </nav>
  )
}
