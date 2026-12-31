import { TEXTS } from './Analysis.texts'
import { diaryWord } from './diaryWords'
import { useLanguage, useTexts } from './language'
import { analyse, onsetCounts, MIN_N, scores, type Eintrag } from './model'

const pos = (v: number) => `${(Math.max(0, Math.min(3, v)) / 3) * 100}%`

function Line({ name, mit, ohne, hot }: { name: string; mit: number; ohne: number; hot: boolean }) {
  const { locale } = useTexts(TEXTS)
  const fmt1 = (x: number) => x.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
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

function Kpi({ value, name }: { value: number; name: string }) {
  return (
    <div className="ui-kpi">
      <b>{value}</b>
      <span>{name}</span>
    </div>
  )
}

export function Analysis({ entries }: { entries: Eintrag[] }) {
  const texts = useTexts(TEXTS)
  const language = useLanguage()
  const rated = entries.filter((e) => scores(e))
  const open = entries.length - rated.length
  const days = new Set(entries.map((e) => e.datum)).size
  const rows = analyse(entries)
  const onset = onsetCounts(entries)
  const maxOnset = Math.max(1, ...onset.map(([, c]) => c))

  return (
    <div className="stack">
      <div className="ui-kpis">
        <Kpi value={entries.length} name={texts.meals} />
        <Kpi value={rated.length} name={texts.rated} />
        <Kpi value={open} name={texts.open} />
        <Kpi value={days} name={texts.days} />
      </div>

      {rated.length < 2 ? (
        <p className="ui-empty">{texts.tooFew}</p>
      ) : (
        <>
          {rated.length < 15 && <p className="note">{texts.littleData(MIN_N)}</p>}
          <div className="dl">
            <span className="key">
              <i className="kdot mit" />
              {texts.withFeature}
            </span>
            <span className="key">
              <i className="kdot ohne" />
              {texts.without}
            </span>
            <span className="key">
              <i className="kdot hot" />
              {texts.markedKey(MIN_N)}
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
              <span className="v">{texts.withWithout}</span>
            </div>
            {rows.map((r) => (
              <div className="frow" key={`${r.gruppe}|${r.label}`}>
                <div className="frow-head">
                  <div>
                    <span className="ui-section-title">{diaryWord(r.gruppe, language)}</span>{' '}
                    <strong>{diaryWord(r.label, language)}</strong>
                    {r.auffaellig ? (
                      <span className="ui-badge flag">{texts.marked}</span>
                    ) : r.n < MIN_N ? (
                      <span className="few">{texts.few}</span>
                    ) : null}
                  </div>
                  <span className="n">{r.n}×</span>
                </div>
                <Line name={texts.stomach} mit={r.magenMit} ohne={r.magenOhne} hot={r.magenAuffaellig} />
                <Line name={texts.bowel} mit={r.darmMit} ohne={r.darmOhne} hot={r.darmAuffaellig} />
              </div>
            ))}
          </div>
        </>
      )}

      {onset.some(([, c]) => c > 0) && (
        <div className="stack tight">
          <h3>{texts.onsetHeading}</h3>
          <p className="note">{texts.onsetNote}</p>
          <div className="bars">
            {onset.map(([label, count]) => (
              <div className="bar" key={label}>
                <span>{diaryWord(label, language)}</span>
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
