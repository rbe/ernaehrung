import { useEffect, useRef, useState } from 'react'
import { Seg } from './controls'
import { TEXTS } from './DayForm.texts'
import { useTexts } from './language'
import { DATE, OPTS, blankDay, type Tag } from './model'
import { rebased } from './rebase'

type Props = {
  date: string
  tage: Record<string, Tag>
  disabled: boolean
  onDateChange: (date: string) => void
  onSave: (day: Tag) => Promise<boolean>
}

export function DayForm({ date, tage, disabled, onDateChange, onSave }: Props) {
  const texts = useTexts(TEXTS)
  const [form, setForm] = useState<Tag>(() => tage[date] ?? blankDay(date))
  const [error, setError] = useState<'' | keyof typeof texts.errors>('')
  const [busy, setBusy] = useState(false)

  // Load the stored day whenever the date changes. New stored values for the same
  // date do not overwrite what is being typed.
  const stored = tage[date]
  const base = useRef({ date, day: form })
  useEffect(() => {
    const before = base.current
    const day = stored ?? blankDay(date)
    base.current = { date, day }
    if (before.date === date) {
      setForm((f) => rebased(f, before.day, day))
      return
    }
    setForm(day)
    setError('')
  }, [date, stored])

  const set = <K extends keyof Tag>(key: K, value: Tag[K]) => setForm((f) => ({ ...f, [key]: value }))

  async function save() {
    setError('')
    if (!DATE.test(form.datum)) {
      setError('date')
      return
    }
    setBusy(true)
    const ok = await onSave({
      ...form,
      bewegung: form.bewegung.trim(),
      medikamente: form.medikamente.trim(),
      notiz: form.notiz.trim(),
    })
    setBusy(false)
    if (!ok) setError('save')
  }

  return (
    <div className="stack">
      <div className="ui-card">
        <div className="block-head">
          <h2>{texts.heading}</h2>
          <span className="hint">{texts.hint}</span>
        </div>
        <label className="field narrow">
          <span className="lbl">{texts.date}</span>
          <input type="date" id="d-datum" value={date} onChange={(e) => onDateChange(e.target.value)} />
        </label>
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
        <button
          type="button"
          className="ui-btn ui-btn--primary"
          disabled={busy || disabled}
          onClick={() => void save()}
        >
          {texts.save}
        </button>
        <span className="err" role="alert">
          {error && texts.errors[error]}
        </span>
      </div>
    </div>
  )
}
