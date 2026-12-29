import { useCallback, useEffect, useRef, useState } from 'react'
import { ConflictError, loadDiary, saveDiary } from './api'
import { Analysis } from './Analysis'
import { DataPanel } from './DataPanel'
import { DayForm } from './DayForm'
import { Guide } from './Guide'
import { History } from './History'
import { MealForm } from './MealForm'
import { Seg } from './controls'
import { blankMeal, newId, today, type Eintrag, type Tag, type Tagebuch } from './model'
import type { MergeResult } from './transfer'

const TABS = [
  ['eintragen', 'Eintragen'],
  ['verlauf', 'Verlauf'],
  ['auswertung', 'Auswertung'],
  ['anleitung', 'Anleitung'],
  ['daten', 'Daten'],
] as const
type TabId = (typeof TABS)[number][0]

const MODE_MEAL = 'Mahlzeit'
const MODE_DAY = 'Tag (Stuhlgang, Schlaf, Stress)'

function tabFromHash(): TabId {
  const hash = window.location.hash.slice(1)
  return (TABS.find(([id]) => id === hash)?.[0] ?? 'eintragen') as TabId
}

export type DiaryPageProps = {
  /** The start of the URL of the diary API (rule 9 of the contract). Empty on its own origin. */
  apiBase: string
}

/** The diary: one page of the UI package and of the own application (docs/adr/ADR-0010.md). */
export function DiaryPage({ apiBase }: DiaryPageProps) {
  const [diary, setDiary] = useState<Tagebuch | null>(null)
  const [filePath, setFilePath] = useState('')
  const [loadError, setLoadError] = useState(false)
  const [banner, setBanner] = useState('')
  const [tab, setTabState] = useState<TabId>(tabFromHash)
  const [mode, setMode] = useState<'meal' | 'day'>('meal')
  const [draft, setDraft] = useState<Eintrag>(() => blankMeal())
  const [editing, setEditing] = useState(false)
  const [focusSymptoms, setFocusSymptoms] = useState(false)
  const [dayDate, setDayDate] = useState(today())
  const [toast, setToast] = useState('')
  const revision = useRef('')
  const current = useRef<Tagebuch | null>(null)
  const chain = useRef<Promise<unknown>>(Promise.resolve())

  const reload = useCallback(async () => {
    try {
      const file = await loadDiary(apiBase)
      revision.current = file.revision
      current.current = file.data
      setDiary(file.data)
      setDraft((open) => (open.id && file.data.eintraege.find((e) => e.id === open.id)) || open)
      setFilePath(file.path)
      setLoadError(false)
      setBanner('')
    } catch {
      setLoadError(true)
    }
  }, [apiBase])

  useEffect(() => {
    void reload()
  }, [reload])

  useEffect(() => {
    const onHash = () => setTabState(tabFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 2200)
    return () => clearTimeout(timer)
  }, [toast])

  function setTab(next: TabId) {
    setTabState(next)
    if (window.location.hash.slice(1) !== next) history.replaceState(null, '', `#${next}`)
    window.scrollTo(0, 0)
  }

  /** Applies `update` to the latest saved diary and writes it. One write at a time. */
  function persist(update: (d: Tagebuch) => Tagebuch): Promise<boolean> {
    const run = chain.current.then(async () => {
      const base = current.current
      if (!base) return false
      const next = update(base)
      try {
        revision.current = await saveDiary(apiBase, next, revision.current)
        current.current = next
        setDiary(next)
        setBanner('')
        return true
      } catch (error) {
        setBanner(
          error instanceof ConflictError
            ? 'Die Tagebuchdatei wurde außerhalb dieses Fensters geändert. Lade neu und speichere dann noch einmal.'
            : 'Die lokale Datei ließ sich nicht schreiben.',
        )
        return false
      }
    })
    chain.current = run
    return run
  }

  async function saveMeal(entry: Eintrag): Promise<boolean> {
    const now = new Date().toISOString()
    const saved: Eintrag = { ...entry, id: entry.id || newId(), erstellt: entry.erstellt || now, geaendert: now }
    const ok = await persist((d) => {
      const exists = d.eintraege.some((e) => e.id === saved.id)
      return {
        ...d,
        eintraege: exists ? d.eintraege.map((e) => (e.id === saved.id ? saved : e)) : [...d.eintraege, saved],
      }
    })
    if (ok) {
      setToast('Gespeichert')
      resetMeal()
      setTab('verlauf')
    }
    return ok
  }

  async function saveDay(day: Tag): Promise<boolean> {
    const saved: Tag = { ...day, geaendert: new Date().toISOString() }
    const ok = await persist((d) => ({ ...d, tage: { ...d.tage, [saved.datum]: saved } }))
    if (ok) setToast('Tag gespeichert')
    return ok
  }

  async function deleteMeal(entry: Eintrag) {
    const ok = await persist((d) => ({ ...d, eintraege: d.eintraege.filter((e) => e.id !== entry.id) }))
    if (ok) setToast('Gelöscht')
  }

  function importMerged(result: MergeResult): Promise<boolean> {
    return persist((d) => {
      // Merge again against the latest file state in case it changed meanwhile.
      const ids = new Set(d.eintraege.map((e) => e.id))
      const added = result.diary.eintraege.filter((e) => !ids.has(e.id))
      return { eintraege: [...d.eintraege, ...added], tage: { ...d.tage, ...result.diary.tage } }
    })
  }

  function resetMeal() {
    setDraft(blankMeal())
    setEditing(false)
    setFocusSymptoms(false)
  }

  function editMeal(entry: Eintrag, symptoms: boolean) {
    setDraft(entry)
    setEditing(true)
    setFocusSymptoms(symptoms)
    setMode('meal')
    setTabState('eintragen')
    history.replaceState(null, '', '#eintragen')
  }

  function editDay(date: string) {
    setDayDate(date)
    setMode('day')
    setTab('eintragen')
  }

  return (
    <div className="ernaehrung-ui">
      <div className="wrap">
        <header>
          <h1>Verträglichkeitstagebuch</h1>
          <p className="sub">
            Was du isst, wie es dir danach geht, und welche Muster sich daraus ergeben. Das Tagebuch liegt in einer
            Datei auf diesem Rechner.
          </p>
        </header>

        <nav className="tabs" role="tablist" aria-label="Bereiche">
          {TABS.map(([id, label]) => (
            <button key={id} className="tab" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </nav>

        {loadError && (
          <div className="status">
            Die lokale Tagebuchdatei ließ sich nicht lesen. Starte die App mit <code>make dev</code>,{' '}
            <code>make run</code> oder <code>ernaehrung</code>, damit sie lokal speichern kann.{' '}
            <button type="button" className="link" onClick={() => void reload()}>
              Erneut versuchen
            </button>
          </div>
        )}
        {banner && (
          <div className="status" role="alert">
            {banner}{' '}
            <button type="button" className="link" onClick={() => void reload()}>
              Neu laden
            </button>
          </div>
        )}

        {!diary && !loadError && <p className="empty">Tagebuch wird geladen …</p>}

        {diary && (
          <main className="panel">
            {tab === 'eintragen' && (
              <>
                <Seg
                  label="Art des Eintrags"
                  optional={false}
                  options={[MODE_MEAL, MODE_DAY]}
                  value={mode === 'meal' ? MODE_MEAL : MODE_DAY}
                  onChange={(v) => setMode(v === MODE_DAY ? 'day' : 'meal')}
                />
                {mode === 'meal' ? (
                  <MealForm
                    initial={draft}
                    editing={editing}
                    focusSymptoms={focusSymptoms}
                    disabled={loadError}
                    onSave={saveMeal}
                    onCancel={() => {
                      resetMeal()
                      setTab('verlauf')
                    }}
                  />
                ) : (
                  <DayForm
                    date={dayDate}
                    tage={diary.tage}
                    disabled={loadError}
                    onDateChange={setDayDate}
                    onSave={saveDay}
                  />
                )}
              </>
            )}
            {tab === 'verlauf' && (
              <>
                <h2>Verlauf</h2>
                <History diary={diary} onEdit={editMeal} onEditDay={editDay} onDelete={(e) => void deleteMeal(e)} />
              </>
            )}
            {tab === 'auswertung' && (
              <>
                <div>
                  <h2>Auswertung</h2>
                  <p className="sub">
                    Vergleicht Mahlzeiten mit und ohne ein Merkmal. Magen = Völlegefühl, Druck, Sodbrennen. Darm =
                    Blähbauch, Winde, Krämpfe. Jeweils das stärkste Symptom, 0 bis 3.
                  </p>
                </div>
                <Analysis entries={diary.eintraege} />
              </>
            )}
            {tab === 'anleitung' && <Guide />}
            {tab === 'daten' && (
              <DataPanel diary={diary} filePath={filePath} disabled={loadError} onImport={importMerged} />
            )}
          </main>
        )}

        {toast && (
          <div className="toast" role="status">
            {toast}
          </div>
        )}
      </div>
    </div>
  )
}
