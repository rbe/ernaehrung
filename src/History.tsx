import { useEffect, useState } from 'react'
import { LABEL, scores, sortEntries, type Eintrag, type Tagebuch } from './model'

export function fmtDate(iso: string, now = new Date()): string {
  const [y, m, d] = iso.split('-').map(Number)
  const opt: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }
  if (y !== now.getFullYear()) opt.year = 'numeric'
  return new Date(y, m - 1, d).toLocaleDateString('de-DE', opt)
}

type Props = {
  diary: Tagebuch
  onEdit: (entry: Eintrag, symptoms: boolean) => void
  onEditDay: (date: string) => void
  onDelete: (entry: Eintrag) => void
}

export function History({ diary, onEdit, onEditDay, onDelete }: Props) {
  const dates = new Set(diary.eintraege.map((e) => e.datum))
  Object.keys(diary.tage).forEach((d) => dates.add(d))
  const sorted = [...dates].sort().reverse()

  if (!sorted.length) {
    return <p className="empty">Noch keine Einträge. Trag deine nächste Mahlzeit unter „Eintragen“ ein.</p>
  }

  return (
    <div className="stack">
      {sorted.map((d) => {
        const t = diary.tage[d]
        const extra = t ? [t.bewegung, t.medikamente, t.notiz].filter(Boolean).join(' · ') : ''
        return (
          <section className="day" key={d}>
            <div className="day-head">
              <h3>{fmtDate(d)}</h3>
              <div className="daymeta">
                {t?.stuhl && (
                  <span>
                    {t.stuhl === 'keiner'
                      ? 'kein Stuhlgang'
                      : `Stuhl Typ ${t.stuhl}${t.anzahl ? ` · ${t.anzahl}×` : ''}`}
                  </span>
                )}
                {t?.schlaf && <span>Schlaf {t.schlaf}</span>}
                {t?.stress && <span>Stress {t.stress}</span>}
                <button type="button" className="link" onClick={() => onEditDay(d)}>
                  {t ? 'Tag bearbeiten' : 'Tag eintragen'}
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
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const timer = setTimeout(() => setArmed(false), 4000)
    return () => clearTimeout(timer)
  }, [armed])

  const sc = scores(e)
  const meta = [
    e.mahlzeit,
    e.ort,
    e.portion && e.portion !== 'normal' ? `Portion ${e.portion}` : '',
    e.tempo === 'hastig' ? 'hastig' : '',
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <article className="entry">
      <div className="t">{e.zeit || '–'}</div>
      <div>
        <div className="meta">{meta}</div>
        {e.essen && <div className="what">{e.essen}</div>}
        {e.getraenke && <div className="note">Getränke: {e.getraenke}</div>}
        {e.marker.length > 0 && (
          <div className="tags">
            {e.marker.map((m) => (
              <span className="tag" key={m}>
                {LABEL[m] || m}
              </span>
            ))}
          </div>
        )}
        <div className="pills">
          {!sc && (
            <button type="button" className="pill pending" onClick={() => onEdit(e, true)}>
              Beschwerden nachtragen
            </button>
          )}
          {sc && sc.magen === 0 && sc.darm === 0 && <span className="pill s0">keine Beschwerden</span>}
          {sc && (sc.magen > 0 || sc.darm > 0) && (
            <>
              <span className={`pill s${sc.magen}`}>Magen {sc.magen}</span>
              <span className={`pill s${sc.darm}`}>Darm {sc.darm}</span>
              {e.beginn && <span className="note">ab {e.beginn}</span>}
            </>
          )}
        </div>
        {e.notiz && <p className="note entry-note">{e.notiz}</p>}
        <div className="links">
          <button type="button" className="link" onClick={() => onEdit(e, false)}>
            Bearbeiten
          </button>
          <button
            type="button"
            className="link danger"
            onClick={() => {
              if (armed) onDelete(e)
              else setArmed(true)
            }}
          >
            {armed ? 'Wirklich löschen?' : 'Löschen'}
          </button>
        </div>
      </div>
    </article>
  )
}
