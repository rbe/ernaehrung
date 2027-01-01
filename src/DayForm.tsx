import { useEffect, useRef, useState } from 'react'
import { Seg } from './controls'
import { TEXTS } from './DayForm.texts'
import { useTexts } from './language'
import { changedFields, without } from './mealContent'
import { DATE, OPTS, blankDay, type Tag } from './model'
import { rebased } from './rebase'
import { SaveState } from './SaveState'
import { useAutosave } from './useAutosave'

type Props = {
  date: string
  stored: Tag | undefined
  onDateChange: (date: string) => void
  onSave: (date: string, changes: Partial<DayContent>) => Promise<void>
}

type DayContent = Omit<Tag, 'datum' | 'geaendert'>

const contentOf = (day: Tag): DayContent => without(day, 'datum', 'geaendert')

const contentToStore = (form: DayContent): DayContent => ({
  ...form,
  bewegung: form.bewegung.trim(),
  medikamente: form.medikamente.trim(),
  notiz: form.notiz.trim(),
})

export function DayForm({ onDateChange, ...day }: Props) {
  const texts = useTexts(TEXTS)
  return (
    <div className="stack">
      <div className="ui-card">
        <div className="block-head">
          <h2>{texts.heading}</h2>
          <span className="hint">{texts.hint}</span>
        </div>
        <label className="field narrow">
          <span className="lbl">{texts.date}</span>
          <input type="date" id="d-datum" value={day.date} onChange={(e) => onDateChange(e.target.value)} />
        </label>
      </div>
      <DayFields key={day.date} {...day} />
    </div>
  )
}

/** The fields of one day. The date stands outside, so that it keeps the focus when the day changes. */
function DayFields({ date, stored, onSave }: Omit<Props, 'onDateChange'>) {
  const texts = useTexts(TEXTS)
  const [form, setForm] = useState<DayContent>(() => contentOf(stored ?? blankDay(date)))
  // What the file holds as far as this form knows.
  const base = useRef(contentToStore(form))

  // What another window or the assistant changed meanwhile does not overwrite what is being typed.
  useEffect(() => {
    const before = base.current
    const content = contentToStore(contentOf(stored ?? blankDay(date)))
    base.current = content
    setForm((f) => rebased(f, before, content))
  }, [date, stored])

  const isDay = DATE.test(date)
  const save = useAutosave(isDay ? contentToStore(form) : null, async (content) => {
    const before = base.current
    const changes = changedFields(before, content)
    if (Object.keys(changes).length === 0) return
    // At once, so that the answer of the file counts as older than what the person changes now.
    base.current = content
    try {
      await onSave(date, changes)
    } catch (error) {
      base.current = before
      throw error
    }
  })

  const set = <K extends keyof DayContent>(key: K, value: DayContent[K]) => setForm((f) => ({ ...f, [key]: value }))

  return (
    <div className="stack" onBlur={() => void save.flush()}>
      <div className="ui-card">
        <div className="field">
          <span className="lbl">{texts.stoolType}</span>
          <Seg label={texts.stool} options={OPTS.stuhl} value={form.stuhl} onChange={(v) => set('stuhl', v)} />
          <span className="hint">{texts.stoolHint}</span>
        </div>
        <label className="field narrow">
          <span className="lbl">{texts.count}</span>
          <input
            type="number"
            id="d-anzahl"
            min={0}
            max={15}
            inputMode="numeric"
            placeholder={texts.countExample}
            value={form.anzahl ?? ''}
            onChange={(e) => {
              const v = e.target.value
              set('anzahl', v === '' ? null : Math.max(0, Math.min(15, Math.round(Number(v)) || 0)))
            }}
          />
        </label>
        <div className="row2">
          <div className="field">
            <span className="lbl">{texts.sleepLastNight}</span>
            <Seg label={texts.sleep} options={OPTS.schlaf} value={form.schlaf} onChange={(v) => set('schlaf', v)} />
          </div>
          <div className="field">
            <span className="lbl">{texts.stressToday}</span>
            <Seg label={texts.stress} options={OPTS.stress} value={form.stress} onChange={(v) => set('stress', v)} />
          </div>
        </div>
        <label className="field">
          <span className="lbl">{texts.exercise}</span>
          <input
            type="text"
            id="d-bewegung"
            value={form.bewegung}
            onChange={(e) => set('bewegung', e.target.value)}
            placeholder={texts.exerciseExample}
          />
        </label>
        <label className="field">
          <span className="lbl">{texts.medicine}</span>
          <input
            type="text"
            id="d-medikamente"
            value={form.medikamente}
            onChange={(e) => set('medikamente', e.target.value)}
            placeholder={texts.medicineExample}
          />
        </label>
        <label className="field">
          <span className="lbl">{texts.note}</span>
          <textarea
            id="d-notiz"
            value={form.notiz}
            onChange={(e) => set('notiz', e.target.value)}
            placeholder={texts.noteExample}
          />
        </label>
      </div>
      <div className="actions">
        <SaveState save={save} invalid={texts.noDate} />
      </div>
    </div>
  )
}
