import type { SubsystemPageProps } from '@rbe/orgme-contract'
import { EmptyState, ErrorState, PageHead } from '@rbe/orgme-ui'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ConflictError, loadDiary, saveDiary } from './api'
import { Analysis } from './Analysis'
import { DataPanel } from './DataPanel'
import { DayForm } from './DayForm'
import { TEXTS, type DiaryTexts } from './DiaryPage.texts'
import { Guide } from './Guide'
import { History } from './History'
import { useTexts } from './language'
import { MealForm } from './MealForm'
import { Seg } from './controls'
import { blankMeal, newId, today, type Eintrag, type Tag, type Tagebuch } from './model'
import type { MergeResult } from './transfer'

const TABS = ['eintragen', 'verlauf', 'auswertung', 'anleitung', 'daten'] as const
type TabId = (typeof TABS)[number]
type Mode = keyof DiaryTexts['modes']
type Toast = '' | keyof DiaryTexts['toasts']
type Problem = '' | keyof DiaryTexts['problems']

function tabFromHash(): TabId {
  const hash = window.location.hash.slice(1)
  return TABS.find((id) => id === hash) ?? 'eintragen'
}

/** The props of rule 9 of the contract that the diary uses. */
export type DiaryPageProps = Pick<SubsystemPageProps, 'apiBase' | 'language'>

/** The diary: one page of the UI package and of the own application (docs/adr/ADR-0010.md). */
export function DiaryPage({ apiBase }: DiaryPageProps) {
  const texts = useTexts(TEXTS)
  const [diary, setDiary] = useState<Tagebuch | null>(null)
  const [filePath, setFilePath] = useState('')
  const [loadError, setLoadError] = useState(false)
  const [banner, setBanner] = useState<Problem>('')
  const [tab, setTabState] = useState<TabId>(tabFromHash)
  const [mode, setMode] = useState<Mode>('meal')
  const [draft, setDraft] = useState<Eintrag>(() => blankMeal())
  const [editing, setEditing] = useState(false)
  const [focusSymptoms, setFocusSymptoms] = useState(false)
  const [dayDate, setDayDate] = useState(today())
  const [toast, setToast] = useState<Toast>('')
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
        setBanner(error instanceof ConflictError ? 'conflict' : 'write')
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
      setToast('saved')
      resetMeal()
      setTab('verlauf')
    }
    return ok
  }

  async function saveDay(day: Tag): Promise<boolean> {
    const saved: Tag = { ...day, geaendert: new Date().toISOString() }
    const ok = await persist((d) => ({ ...d, tage: { ...d.tage, [saved.datum]: saved } }))
    if (ok) setToast('daySaved')
    return ok
  }

  async function deleteMeal(entry: Eintrag) {
    const ok = await persist((d) => ({ ...d, eintraege: d.eintraege.filter((e) => e.id !== entry.id) }))
    if (ok) setToast('deleted')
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
      <PageHead title={texts.title} sub={texts.sub} />

      <nav className="ui-tabs" role="tablist" aria-label={texts.areas}>
        {TABS.map((id) => (
          <button
            key={id}
            type="button"
            className="ui-tab"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
          >
            {texts.tabs[id]}
          </button>
        ))}
      </nav>

      {loadError && (
        <ErrorState onRetry={() => void reload()} retryLabel={texts.retry}>
          {texts.loadFailed} <code>make dev</code>, <code>make run</code> {texts.or} <code>ernaehrung</code>
          {texts.loadFailedEnd}
        </ErrorState>
      )}
      {banner && (
        <ErrorState onRetry={() => void reload()} retryLabel={texts.reload}>
          {texts.problems[banner]}
        </ErrorState>
      )}

      {!diary && !loadError && <EmptyState>{texts.loading}</EmptyState>}

      {diary && (
        <div className="panel">
          {tab === 'eintragen' && (
            <>
              <Seg
                label={texts.entryKind}
                optional={false}
                options={['meal', 'day']}
                show={(option) => texts.modes[option as Mode]}
                value={mode}
                onChange={(v) => setMode(v as Mode)}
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
              <h2>{texts.history}</h2>
              <History diary={diary} onEdit={editMeal} onEditDay={editDay} onDelete={(e) => void deleteMeal(e)} />
            </>
          )}
          {tab === 'auswertung' && (
            <>
              <div>
                <h2>{texts.analysis}</h2>
                <p className="ui-sub">{texts.analysisIntro}</p>
              </div>
              <Analysis entries={diary.eintraege} />
            </>
          )}
          {tab === 'anleitung' && <Guide />}
          {tab === 'daten' && (
            <DataPanel diary={diary} filePath={filePath} disabled={loadError} onImport={importMerged} />
          )}
        </div>
      )}

      {toast && (
        <div className="toast" role="status">
          {texts.toasts[toast]}
        </div>
      )}
    </div>
  )
}
