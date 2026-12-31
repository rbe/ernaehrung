import { useEffect, useRef, useState } from 'react'
import { MultiSeg, Scale, Seg } from './controls'
import { diaryWord } from './diaryWords'
import { useLanguage, useTexts } from './language'
import { TEXTS } from './MealForm.texts'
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
  const texts = useTexts(TEXTS)
  const language = useLanguage()
  const [form, setForm] = useState<Eintrag>(initial)
  const [error, setError] = useState<'' | keyof typeof texts.errors>('')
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
      setError('date')
      return
    }
    if (!form.essen.trim() && !form.marker.length) {
      setError('empty')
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
    if (!ok) setError('save')
  }

  return (
    <div className="stack">
      <div className="ui-card">
        <div className="block-head">
          <h2>{editing ? texts.editEntry : texts.newMeal}</h2>
          {editing && <span className="hint">{texts.editingHint}</span>}
        </div>
        <div className="row2">
          <label className="field">
            <span className="lbl">{texts.date}</span>
            <input type="date" id="f-datum" value={form.datum} onChange={(e) => set('datum', e.target.value)} />
          </label>
          <label className="field">
            <span className="lbl">{texts.time}</span>
            <input type="time" id="f-zeit" value={form.zeit} onChange={(e) => set('zeit', e.target.value)} />
          </label>
        </div>
        <div className="field">
          <span className="lbl">{texts.meal}</span>
          <Seg label={texts.meal} options={OPTS.mahlzeit} value={form.mahlzeit} onChange={(v) => set('mahlzeit', v)} />
        </div>
        <div className="field">
          <span className="lbl">{texts.place}</span>
          <Seg label={texts.place} options={OPTS.ort} value={form.ort} onChange={(v) => set('ort', v)} />
        </div>
        <label className="field">
          <span className="lbl">{texts.food}</span>
          <textarea
            id="f-essen"
            value={form.essen}
            onChange={(e) => set('essen', e.target.value)}
            placeholder={texts.foodExample}
          />
        </label>
        <label className="field">
          <span className="lbl">{texts.drinks}</span>
          <input
            type="text"
            id="f-getraenke"
            value={form.getraenke}
            onChange={(e) => set('getraenke', e.target.value)}
            placeholder={texts.drinksExample}
          />
        </label>
        <div className="row2">
          <div className="field">
            <span className="lbl">{texts.portion}</span>
            <Seg
              label={texts.portion}
              options={OPTS.portion}
              value={form.portion}
              onChange={(v) => set('portion', v)}
            />
          </div>
          <div className="field">
            <span className="lbl">{texts.pace}</span>
            <Seg label={texts.pace} options={OPTS.tempo} value={form.tempo} onChange={(v) => set('tempo', v)} />
          </div>
        </div>
        <div className="field">
          <span className="lbl">{texts.preparation}</span>
          <MultiSeg
            label={texts.preparation}
            items={OPTS.zubereitung.map((z) => [z, z])}
            values={form.zubereitung}
            onChange={(v) => set('zubereitung', v)}
          />
        </div>
      </div>

      <div className="ui-card">
        <div className="block-head">
          <h2>{texts.contents}</h2>
          <span className="hint">{texts.contentsHint}</span>
        </div>
        <div className="groups">
          {MARKER_GROUPS.map((g) => (
            <div className="group" key={g.name}>
              <span className="ui-section-title">{diaryWord(g.name, language)}</span>
              <MultiSeg
                label={diaryWord(g.name, language)}
                items={g.items}
                values={form.marker}
                onChange={(v) => set('marker', v)}
              />
            </div>
          ))}
        </div>
        {hasBack && (
          <div className="sub-block">
            <p className="ui-section-title">{texts.bread}</p>
            <div className="field">
              <span className="lbl">{texts.breadFrom}</span>
              <Seg
                label={texts.breadFrom}
                options={OPTS.backHerkunft}
                value={form.backHerkunft}
                onChange={(v) => set('backHerkunft', v)}
              />
            </div>
            <div className="field">
              <span className="lbl">{texts.dough}</span>
              <Seg
                label={texts.dough}
                options={OPTS.backTeig}
                value={form.backTeig}
                onChange={(v) => set('backTeig', v)}
              />
              <span className="hint">{texts.doughHint}</span>
            </div>
          </div>
        )}
      </div>

      <div className="ui-card" ref={symRef}>
        <div className="block-head">
          <h2>{texts.symptoms}</h2>
          <button
            type="button"
            className="ui-btn ui-btn--secondary ui-btn--sm"
            onClick={() =>
              setForm((f) => ({
                ...f,
                beginn: '',
                sym: { voelle: 0, sodbrennen: 0, blaehbauch: 0, winde: 0, schmerz: 0 },
              }))
            }
          >
            {texts.noSymptoms}
          </button>
        </div>
        <p className="hint">{texts.symptomsHint}</p>
        <div>
          {SYM.map(([key, label]) => (
            <div className="sym" key={key}>
              <span>{diaryWord(label, language)}</span>
              <Scale
                label={diaryWord(label, language)}
                value={form.sym[key]}
                onChange={(v) => set('sym', { ...form.sym, [key]: v })}
              />
            </div>
          ))}
        </div>
        <div className="field">
          <span className="lbl">{texts.onsetQuestion}</span>
          <Seg label={texts.onset} options={OPTS.beginn} value={form.beginn} onChange={(v) => set('beginn', v)} />
        </div>
        <label className="field">
          <span className="lbl">{texts.duration}</span>
          <input
            type="text"
            id="f-dauer"
            value={form.dauer}
            onChange={(e) => set('dauer', e.target.value)}
            placeholder={texts.durationExample}
          />
        </label>
        <label className="field">
          <span className="lbl">{texts.note}</span>
          <textarea
            id="f-notiz"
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
          {editing ? texts.saveChanges : texts.saveMeal}
        </button>
        {editing && (
          <button type="button" className="ui-btn ui-btn--secondary" onClick={onCancel}>
            {texts.cancel}
          </button>
        )}
        <span className="err" role="alert">
          {error && texts.errors[error]}
        </span>
      </div>
    </div>
  )
}
