import { Btn } from '@rbe/orgme-ui'
import { isoWeekStart, shiftWeek, todayKey, weekRangeLabel } from './weekDates'

export function WeekNav({ weekStart, onChange }: { weekStart: string; onChange: (weekStart: string) => void }) {
  const currentWeek = isoWeekStart(todayKey())
  return (
    <nav className="ernaehrung-planer-row" aria-label="Wochennavigation">
      <Btn variant="secondary" aria-label="Vorherige Woche" onClick={() => onChange(shiftWeek(weekStart, -1))}>
        ‹
      </Btn>
      <Btn variant="secondary" disabled={weekStart === currentWeek} onClick={() => onChange(currentWeek)}>
        Heute
      </Btn>
      <Btn variant="secondary" aria-label="Nächste Woche" onClick={() => onChange(shiftWeek(weekStart, 1))}>
        ›
      </Btn>
      <strong>{weekRangeLabel(weekStart)}</strong>
    </nav>
  )
}
