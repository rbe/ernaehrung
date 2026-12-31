import { useEffect, useState } from 'react'
import { diaryWord } from './diaryWords'
import { TEXTS } from './History.texts'
import { useLanguage, useTexts, type Language } from './language'
import { LABEL, scores, sortEntries, type Eintrag, type Tagebuch } from './model'

export function fmtDate(iso: string, language: Language, now = new Date()): string {
  const [y, m, d] = iso.split('-').map(Number)
  const opt: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }
  if (y !== now.getFullYear()) opt.year = 'numeric'
  return new Date(y, m - 1, d).toLocaleDateString(TEXTS[language].locale, opt)
}

type Props = {
  diary: Tagebuch
  onEdit: (entry: Eintrag, symptoms: boolean) => void
  onEditDay: (date: string) => void
  onDelete: (entry: Eintrag) => void
}

export function History({ diary, onEdit, onEditDay, onDelete }: Props) {
  const texts = useTexts(TEXTS)
  const language = useLanguage()
  const dates = new Set(diary.eintraege.map((e) => e.datum))
  Object.keys(diary.tage).forEach((d) => dates.add(d))
  const sorted = [...dates].sort().reverse()

  if (!sorted.length) {
    return <p className="ui-empty">{texts.empty}</p>
  }

  return (
    <div className="stack">
      {sorted.map((d) => {
        const t = diary.tage[d]
        const extra = t ? [t.bewegung, t.medikamente, t.notiz].filter(Boolean).join(' · ') : ''
        return (
          <section className="day" key={d}>
            <div className="day-head">
              <h3>{fmtDate(d, language)}</h3>
              <div className="daymeta">
                {t?.stuhl && (
                  <span>
                    {t.stuhl === 'keiner'
                      ? texts.noStool
                      : `${texts.stoolType(t.stuhl)}${t.anzahl ? ` · ${t.anzahl}×` : ''}`}
                  </span>
                )}
                {t?.schlaf && <span>{texts.sleep(diaryWord(t.schlaf, language))}</span>}
                {t?.stress && <span>{texts.stress(t.stress)}</span>}
                <button type="button" className="ui-btn ui-btn--ghost ui-btn--sm" onClick={() => onEditDay(d)}>
                  {t ? texts.editDay : texts.addDay}
                </button>
              </div>
            </div>
            {extra && <p className="note day-note">{extra}</p>}
            {diary.eintraege
              .filter((e) => e.datum === d)
              .sort(sortEntries)
              .map((e) => (
                <Entry key={e.id} entry={e} onEdit={onEdit} onDelete={onDelete} />
              ))}
          </section>
        )
      })}
    </div>
  )
}

function Entry({
  entry: e,
  onEdit,
  onDelete,
}: {
  entry: Eintrag
  onEdit: Props['onEdit']
  onDelete: Props['onDelete']
}) {
  const texts = useTexts(TEXTS)
  const language = useLanguage()
  const word = (value: string) => diaryWord(value, language)
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const timer = setTimeout(() => setArmed(false), 4000)
    return () => clearTimeout(timer)
  }, [armed])

  const sc = scores(e)
  const meta = [
    word(e.mahlzeit),
    word(e.ort),
    e.portion && e.portion !== 'normal' ? texts.portion(word(e.portion)) : '',
    e.tempo === 'hastig' ? word(e.tempo) : '',
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <article className="entry">
      <div className="t">{e.zeit || '–'}</div>
      <div>
        <div className="meta">{meta}</div>
        {e.essen && <div className="what">{e.essen}</div>}
        {e.getraenke && <div className="note">{texts.drinks(e.getraenke)}</div>}
        {e.marker.length > 0 && (
          <div className="tags">
            {e.marker.map((m) => (
              <span className="ui-badge ui-badge--accent" key={m}>
                {word(LABEL[m] || m)}
              </span>
            ))}
          </div>
        )}
        <div className="ratings">
          {!sc && (
            <button type="button" className="ui-btn ui-btn--secondary ui-btn--sm" onClick={() => onEdit(e, true)}>
              {texts.addSymptoms}
            </button>
          )}
          {sc && sc.magen === 0 && sc.darm === 0 && <span className="ui-badge s0">{texts.noSymptoms}</span>}
          {sc && (sc.magen > 0 || sc.darm > 0) && (
            <>
              <span className={`ui-badge s${sc.magen}`}>{texts.stomach(sc.magen)}</span>
              <span className={`ui-badge s${sc.darm}`}>{texts.bowel(sc.darm)}</span>
              {e.beginn && <span className="note">{texts.from(word(e.beginn))}</span>}
            </>
          )}
        </div>
        {e.notiz && <p className="note entry-note">{e.notiz}</p>}
        <div className="row-actions">
          <button type="button" className="ui-btn ui-btn--ghost ui-btn--sm" onClick={() => onEdit(e, false)}>
            {texts.edit}
          </button>
          <button
            type="button"
            className="ui-btn ui-btn--ghost ui-btn--sm danger"
            onClick={() => {
              if (armed) onDelete(e)
              else setArmed(true)
            }}
          >
            {armed ? texts.confirmRemove : texts.remove}
          </button>
        </div>
      </div>
    </article>
  )
}
