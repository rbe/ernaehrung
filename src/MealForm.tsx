import { useEffect, useRef, useState, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { MultiSeg, Scale, Seg } from './controls'
import { diaryWord } from './diaryWords'
import { useLanguage, useTexts } from './language'
import { TEXTS } from './MealForm.texts'
import { changedFields, contentOf, contentToStore, isBread, problemOf, type MealContent } from './mealContent'
import { MARKER_GROUPS, OPTS, SYM, type Eintrag } from './model'
import { rebased } from './rebase'
import { DoneButtons, SaveState } from './SaveState'
import { useAutosave, type Autosave } from './useAutosave'

type Props = {
  /** The stored entry, or a blank one without an id. Another entry needs a new form. */
  initial: Eintrag
  focusSymptoms: boolean
  /** Stores the changed fields, or a new entry when id is ''. Without `entry`, only the reload failed. */
  onSave: (id: string, changes: Partial<MealContent>) => Promise<{ id: string; entry?: Eintrag }>
  onDone: () => void
  /** Lets the page ask whether the form may go. */
  saveRef: RefObject<Autosave | null>
}

export function MealForm({ initial, focusSymptoms, onSave, onDone, saveRef }: Props) {
  const texts = useTexts(TEXTS)
  const language = useLanguage()
  const [form, setForm] = useState<MealContent>(() => contentOf(initial))
  const symRef = useRef<HTMLDivElement>(null)
  // What the file holds as far as this form knows, and the id as soon as there is one.
  const stored = useRef({ id: initial.id, content: contentToStore(contentOf(initial)) })

  useEffect(() => {
    if (focusSymptoms) symRef.current?.scrollIntoView({ block: 'start' })
    else window.scrollTo(0, 0)
  }, [focusSymptoms])

  const problem = problemOf(form)
  async function store(content: MealContent) {
    const { id, content: before } = stored.current
    const changes = id ? changedFields(before, content) : content
    if (Object.keys(changes).length === 0) return
    const saved = await onSave(id, changes)
    const theirs = saved.entry ? contentToStore(contentOf(saved.entry)) : content
    stored.current = { id: saved.id, content: theirs }
    // What another window or the assistant changed meanwhile comes in, and what the person typed meanwhile stays.
    // At once, so that the next write starts from the merged form.
    flushSync(() => setForm((f) => rebased(f, content, theirs)))
  }
  const save = useAutosave(problem ? null : contentToStore(form), store, {
    typed: contentToStore(form),
    // A new meal has no id yet, so a second request would store it twice.
    leave: initial.id ? (content) => onSave(initial.id, changedFields(stored.current.content, content)) : undefined,
    ref: saveRef,
  })

  const set = <K extends keyof MealContent>(key: K, value: MealContent[K]) => setForm((f) => ({ ...f, [key]: value }))
  const hasBack = isBread(form)

  return (
    <div className="stack" onBlur={save.onBlur}>
      <div className="ui-card">
        <div className="block-head">
          <h2>{initial.id ? texts.editEntry : texts.newMeal}</h2>
          <span className="hint">{texts.savesItself}</span>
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
        <DoneButtons save={save} onDone={onDone} />
        <SaveState save={save} invalid={problem && texts.problems[problem]} />
      </div>
    </div>
  )
}
