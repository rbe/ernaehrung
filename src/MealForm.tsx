import { useEffect, useRef, useState } from 'react'
import { MultiSeg, Scale, Seg } from './controls'
import { BACK, DATE, MARKER_GROUPS, OPTS, SYM, type Eintrag } from './model'
import { rebased } from './rebase'

type Props = {
  initial: Eintrag
  editing: boolean
  focusSymptoms: boolean
  disabled: boolean
  onSave: (entry: Eintrag) => Promise<boolean>
  onCancel: () => void
}

export function MealForm({ initial, editing, focusSymptoms, disabled, onSave, onCancel }: Props) {
  const [form, setForm] = useState<Eintrag>(initial)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const symRef = useRef<HTMLDivElement>(null)

  // A stored entry that changed while it is open does not overwrite what is being typed.
  const base = useRef(initial)
  useEffect(() => {
    const before = base.current
    base.current = initial
    if (initial.id && before.id === initial.id) {
      setForm((f) => rebased(f, before, initial))
      return
    }
    setForm(initial)
    setError('')
  }, [initial])

  useEffect(() => {
    if (focusSymptoms) symRef.current?.scrollIntoView({ block: 'start' })
    else window.scrollTo(0, 0)
  }, [initial, focusSymptoms])

  const set = <K extends keyof Eintrag>(key: K, value: Eintrag[K]) => setForm((f) => ({ ...f, [key]: value }))
  const hasBack = form.marker.some((m) => BACK.has(m))

  async function save() {
    setError('')
    if (!DATE.test(form.datum)) {
      setError('Bitte ein Datum wählen.')
      return
    }
    if (!form.essen.trim() && !form.marker.length) {
      setError('Trag ein, was du gegessen hast, oder tippe die Zutaten an.')
      return
    }
    setBusy(true)
    const ok = await onSave({
      ...form,
      essen: form.essen.trim(),
      getraenke: form.getraenke.trim(),
      dauer: form.dauer.trim(),
      notiz: form.notiz.trim(),
      backHerkunft: hasBack ? form.backHerkunft : '',
      backTeig: hasBack ? form.backTeig : '',
    })
    setBusy(false)
    if (!ok) setError('Speichern hat nicht geklappt. Bitte noch einmal versuchen.')
  }

  return (
    <div className="stack">
      <div className="block">
        <div className="block-head">
          <h2>{editing ? 'Eintrag bearbeiten' : 'Neue Mahlzeit'}</h2>
          {editing && <span className="hint">Du bearbeitest einen gespeicherten Eintrag.</span>}
        </div>
        <div className="row2">
          <label className="field">
            <span className="lbl">Datum</span>
            <input type="date" id="f-datum" value={form.datum} onChange={(e) => set('datum', e.target.value)} />
          </label>
          <label className="field">
            <span className="lbl">Uhrzeit</span>
            <input type="time" id="f-zeit" value={form.zeit} onChange={(e) => set('zeit', e.target.value)} />
          </label>
        </div>
        <div className="field">
          <span className="lbl">Mahlzeit</span>
          <Seg label="Mahlzeit" options={OPTS.mahlzeit} value={form.mahlzeit} onChange={(v) => set('mahlzeit', v)} />
        </div>
        <div className="field">
          <span className="lbl">Wo</span>
          <Seg label="Wo" options={OPTS.ort} value={form.ort} onChange={(v) => set('ort', v)} />
        </div>
        <label className="field">
          <span className="lbl">Was genau?</span>
          <textarea
            id="f-essen"
            value={form.essen}
            onChange={(e) => set('essen', e.target.value)}
            placeholder="Alle Zutaten, auch Soßen, Gewürzmischungen, Aufstrich. Mengen grob schätzen, z. B. 1 große Zwiebel, 2 Scheiben Roggenbrot."
          />
        </label>
        <label className="field">
          <span className="lbl">Getränke dazu</span>
          <input
            type="text"
            id="f-getraenke"
            value={form.getraenke}
            onChange={(e) => set('getraenke', e.target.value)}
            placeholder="z. B. Kaffee mit Milch, Wasser mit Kohlensäure"
          />
        </label>
        <div className="row2">
          <div className="field">
            <span className="lbl">Portion</span>
            <Seg label="Portion" options={OPTS.portion} value={form.portion} onChange={(v) => set('portion', v)} />
          </div>
          <div className="field">
            <span className="lbl">Gegessen</span>
            <Seg label="Gegessen" options={OPTS.tempo} value={form.tempo} onChange={(v) => set('tempo', v)} />
          </div>
        </div>
        <div className="field">
          <span className="lbl">Zubereitung</span>
          <MultiSeg
            label="Zubereitung"
            items={OPTS.zubereitung.map((z) => [z, z])}
            values={form.zubereitung}
            onChange={(v) => set('zubereitung', v)}
          />
        </div>
      </div>

      <div className="block">
        <div className="block-head">
          <h2>Was war drin?</h2>
          <span className="hint">Antippen, was vorkam. Daraus entsteht die Auswertung.</span>
        </div>
        <div className="groups">
          {MARKER_GROUPS.map((g) => (
            <div className="group" key={g.name}>
              <span className="eyebrow">{g.name}</span>
              <MultiSeg label={g.name} items={g.items} values={form.marker} onChange={(v) => set('marker', v)} />
            </div>
          ))}
        </div>
        {hasBack && (
          <div className="sub-block">
            <p className="eyebrow">Backware genauer</p>
            <div className="field">
              <span className="lbl">Woher</span>
              <Seg
                label="Woher"
                options={OPTS.backHerkunft}
                value={form.backHerkunft}
                onChange={(v) => set('backHerkunft', v)}
              />
            </div>
            <div className="field">
              <span className="lbl">Teig</span>
              <Seg label="Teig" options={OPTS.backTeig} value={form.backTeig} onChange={(v) => set('backTeig', v)} />
              <span className="hint">
                Beim Bäcker nachfragen lohnt sich: lange Teigführung und Sauerteig bauen einen Teil der Fructane ab.
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="block" ref={symRef}>
        <div className="block-head">
          <h2>Danach: Beschwerden</h2>
          <button
            type="button"
            className="btn ghost"
            onClick={() =>
              setForm((f) => ({
                ...f,
                beginn: '',
                sym: { voelle: 0, sodbrennen: 0, blaehbauch: 0, winde: 0, schmerz: 0 },
              }))
            }
          >
            Keine Beschwerden
          </button>
        </div>
        <p className="hint">
          Am besten 3 bis 4 Stunden nach dem Essen und abends nachtragen. 0 keine · 1 leicht · 2 mittel · 3 stark.
        </p>
        <div>
          {SYM.map(([key, label]) => (
            <div className="sym" key={key}>
              <span>{label}</span>
              <Scale label={label} value={form.sym[key]} onChange={(v) => set('sym', { ...form.sym, [key]: v })} />
            </div>
          ))}
        </div>
        <div className="field">
          <span className="lbl">Wann ging es los?</span>
          <Seg label="Beginn" options={OPTS.beginn} value={form.beginn} onChange={(v) => set('beginn', v)} />
        </div>
        <label className="field">
          <span className="lbl">Wie lange?</span>
          <input
            type="text"
            id="f-dauer"
            value={form.dauer}
            onChange={(e) => set('dauer', e.target.value)}
            placeholder="z. B. 3 Stunden, bis zum Abend, bis nächsten Morgen"
          />
        </label>
        <label className="field">
          <span className="lbl">Notiz</span>
          <textarea
            id="f-notiz"
            value={form.notiz}
            onChange={(e) => set('notiz', e.target.value)}
            placeholder="Was hat geholfen, was nicht? Besonderheiten?"
          />
        </label>
      </div>

      <div className="actions">
        <button type="button" className="btn" disabled={busy || disabled} onClick={() => void save()}>
          {editing ? 'Änderungen speichern' : 'Mahlzeit speichern'}
        </button>
        {editing && (
          <button type="button" className="btn ghost" onClick={onCancel}>
            Abbrechen
          </button>
        )}
        <span className="err" role="alert">
          {error}
        </span>
      </div>
    </div>
  )
}
