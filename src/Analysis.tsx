import { analyse, onsetCounts, MIN_N, scores, type Eintrag } from './model'

const fmt1 = (x: number) => x.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const pos = (v: number) => `${(Math.max(0, Math.min(3, v)) / 3) * 100}%`

function Line({ name, mit, ohne, hot }: { name: string; mit: number; ohne: number; hot: boolean }) {
  const lo = Math.min(mit, ohne)
  const hi = Math.max(mit, ohne)
  return (
    <div className="tl">
      <span className="k">{name}</span>
      <div className="track" aria-hidden="true">
        <span
          className={`span${hot ? ' hot' : ''}`}
          style={{ left: pos(lo), width: `calc(${pos(hi)} - ${pos(lo)})` }}
        />
        <span className="dot ohne" style={{ left: pos(ohne) }} />
        <span className={`dot mit${hot ? ' hot' : ''}`} style={{ left: pos(mit) }} />
      </div>
      <span className="v">
        {fmt1(mit)} / {fmt1(ohne)}
      </span>
    </div>
  )
}

export function Analysis({ entries }: { entries: Eintrag[] }) {
  const rated = entries.filter((e) => scores(e))
  const open = entries.length - rated.length
  const days = new Set(entries.map((e) => e.datum)).size
  const rows = analyse(entries)
  const onset = onsetCounts(entries)
  const maxOnset = Math.max(1, ...onset.map(([, c]) => c))

  return (
    <div className="stack">
      <div className="kpis">
        <span>
          <b>{entries.length}</b> Mahlzeiten
        </span>
        <span>
          <b>{rated.length}</b> bewertet
        </span>
        <span>
          <b>{open}</b> offen
        </span>
        <span>
          <b>{days}</b> Tage
        </span>
      </div>

      {rated.length < 2 ? (
        <p className="empty">
          Sobald mindestens zwei Mahlzeiten mit Beschwerden bewertet sind, erscheint hier der Vergleich. Aussagekräftig
          wird es nach etwa zwei Wochen.
        </p>
      ) : (
        <>
          {rated.length < 15 && (
            <p className="note">
              Noch wenig Daten. Einzelne Ausreißer verschieben die Werte stark. Erst Merkmale mit mindestens {MIN_N}{' '}
              Mahlzeiten ernst nehmen.
            </p>
          )}
          <div className="dl">
            <span className="key">
              <i className="kdot mit" />
              mit diesem Merkmal
            </span>
            <span className="key">
              <i className="kdot ohne" />
              ohne
            </span>
            <span className="key">
              <i className="kdot hot" />
              auffällig: mind. {MIN_N} Mahlzeiten und 0,75 Punkte schlechter
            </span>
          </div>
          <div>
            <div className="tl">
              <span />
              <div className="ticks">
                {[0, 1, 2, 3].map((t) => (
                  <span key={t} style={{ left: pos(t) }}>
                    {t}
                  </span>
                ))}
              </div>
              <span className="v">mit / ohne</span>
            </div>
            {rows.map((r) => (
              <div className="frow" key={`${r.gruppe}|${r.label}`}>
                <div className="frow-head">
                  <div>
                    <span className="eyebrow">{r.gruppe}</span> <strong>{r.label}</strong>
                    {r.auffaellig ? (
                      <span className="flag">auffällig</span>
                    ) : r.n < MIN_N ? (
                      <span className="few">wenig Daten</span>
                    ) : null}
                  </div>
                  <span className="n">{r.n}×</span>
                </div>
                <Line name="Magen" mit={r.magenMit} ohne={r.magenOhne} hot={r.magenAuffaellig} />
                <Line name="Darm" mit={r.darmMit} ohne={r.darmOhne} hot={r.darmAuffaellig} />
              </div>
            ))}
          </div>
        </>
      )}

      {onset.some(([, c]) => c > 0) && (
        <div className="stack tight">
          <h3>Wann beginnen die Beschwerden?</h3>
          <p className="note">
            Früh (unter 2 h) spricht eher für den Magen: Menge, Fett, Tempo. Spät (2 bis 6 h) eher für Gärung im Darm.
          </p>
          <div className="bars">
            {onset.map(([label, count]) => (
              <div className="bar" key={label}>
                <span>{label}</span>
                <div>
                  <div className="b" style={{ width: `${(count / maxOnset) * 100}%`, minWidth: count ? 4 : 0 }} />
                </div>
                <span className="c">{count}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
