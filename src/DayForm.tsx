import { useEffect, useRef, useState } from 'react'
import { Seg } from './controls'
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
  const [form, setForm] = useState<Tag>(() => tage[date] ?? blankDay(date))
  const [error, setError] = useState('')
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
      setError('Bitte ein Datum wählen.')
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
    if (!ok) setError('Speichern hat nicht geklappt. Bitte noch einmal versuchen.')
  }

  return (
    <div className="stack">
      <div className="block">
        <div className="block-head">
          <h2>Der Tag insgesamt</h2>
          <span className="hint">Einmal am Tag, am besten abends.</span>
        </div>
        <label className="field narrow">
          <span className="lbl">Datum</span>
          <input type="date" id="d-datum" value={date} onChange={(e) => onDateChange(e.target.value)} />
        </label>
        <div className="field">
          <span className="lbl">Stuhlgang (Bristol-Typ)</span>
          <Seg label="Stuhlgang" options={OPTS.stuhl} value={form.stuhl} onChange={(v) => set('stuhl', v)} />
          <span className="hint">
            1 harte Kügelchen · 2 klumpige Wurst · 3 Wurst mit Rissen · 4 glatt und weich · 5 weiche Stücke · 6 breiig ·
            7 flüssig
          </span>
        </div>
        <label className="field narrow">
          <span className="lbl">Wie oft?</span>
          <input
            type="number"
            id="d-anzahl"
            min={0}
            max={15}
            inputMode="numeric"
            placeholder="Anzahl"
            value={form.anzahl ?? ''}
            onChange={(e) => {
              const v = e.target.value
              set('anzahl', v === '' ? null : Math.max(0, Math.min(15, Math.round(Number(v)) || 0)))
            }}
          />
        </label>
        <div className="row2">
          <div className="field">
            <span className="lbl">Schlaf letzte Nacht</span>
            <Seg label="Schlaf" options={OPTS.schlaf} value={form.schlaf} onChange={(v) => set('schlaf', v)} />
          </div>
          <div className="field">
            <span className="lbl">Stress heute (0–3)</span>
            <Seg label="Stress" options={OPTS.stress} value={form.stress} onChange={(v) => set('stress', v)} />
          </div>
        </div>
        <label className="field">
          <span className="lbl">Bewegung</span>
          <input
            type="text"
            id="d-bewegung"
            value={form.bewegung}
            onChange={(e) => set('bewegung', e.target.value)}
            placeholder="z. B. 30 min Spaziergang"
          />
        </label>
        <label className="field">
          <span className="lbl">Medikamente, Tees, Mittel</span>
          <input
            type="text"
            id="d-medikamente"
            value={form.medikamente}
            onChange={(e) => set('medikamente', e.target.value)}
            placeholder="z. B. Fenchel-Anis-Kümmel-Tee, Simeticon"
          />
        </label>
        <label className="field">
          <span className="lbl">Notiz zum Tag</span>
          <textarea
            id="d-notiz"
            value={form.notiz}
            onChange={(e) => set('notiz', e.target.value)}
            placeholder="Reise, Hotel, besondere Belastung, Erkältung …"
          />
        </label>
      </div>
      <div className="actions">
        <button type="button" className="btn" disabled={busy || disabled} onClick={() => void save()}>
          Tag speichern
        </button>
        <span className="err" role="alert">
          {error}
        </span>
      </div>
    </div>
  )
}
