import type { SubsystemPageProps } from '@rbe/orgme-contract'
import { EmptyState, ErrorState, PageHead } from '@rbe/orgme-ui'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { EintragInput, EintragPatch } from '../shared/types'
import { changeDay, changeMeal, ConflictError, createMeal, deleteMeal, loadDiary, saveDiary } from './api'
import { Analysis } from './Analysis'
import { DataPanel } from './DataPanel'
import { DayForm } from './DayForm'
import { TEXTS, type DiaryTexts } from './DiaryPage.texts'
import { Guide } from './Guide'
import { History } from './History'
import { useTexts } from './language'
import { MealForm } from './MealForm'
import { Seg } from './controls'
import type { MealContent } from './mealContent'
import { blankMeal, today, type Eintrag, type Tagebuch } from './model'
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

/** The meal in the form. Another key is another form. */
type OpenMeal = { key: number; entry: Eintrag; focusSymptoms: boolean }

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
  const [open, setOpen] = useState<OpenMeal>(() => ({ key: 0, entry: blankMeal(), focusSymptoms: false }))
  const [dayDate, setDayDate] = useState(today())
  const [toast, setToast] = useState<Toast>('')
  const revision = useRef('')
  const current = useRef<Tagebuch | null>(null)
  const chain = useRef<Promise<unknown>>(Promise.resolve())

  /** Loads the diary. `saved` names the entry that the form with this key just stored. */
  const reload = useCallback(
    async (saved?: { key: number; id: string }) => {
      try {
        const file = await loadDiary(apiBase)
        revision.current = file.revision
        current.current = file.data
        setDiary(file.data)
        setOpen((now) => {
          const id = saved?.key === now.key ? saved.id : now.entry.id
          return { ...now, entry: file.data.eintraege.find((e) => e.id === id) ?? now.entry }
        })
        setFilePath(file.path)
        setLoadError(false)
        setBanner('')
      } catch {
        setLoadError(true)
      }
    },
    [apiBase],
  )

  useEffect(() => {
    void reload()
  }, [reload])

  const showTab = useCallback((next: TabId) => {
    // A stored meal does not stay in the form, or the next meal would overwrite it.
    if (next !== 'eintragen') setOpen(({ key }) => ({ key: key + 1, entry: blankMeal(), focusSymptoms: false }))
    setTabState(next)
  }, [])

  useEffect(() => {
    const onHash = () => showTab(tabFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [showTab])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 2200)
    return () => clearTimeout(timer)
  }, [toast])

  function setTab(next: TabId) {
    showTab(next)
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

  async function saveMeal(id: string, changes: Partial<MealContent>): Promise<string> {
    // The server checks each value. The form offers only values of the contract.
    const meal = id
      ? await changeMeal(apiBase, id, changes as EintragPatch)
      : await createMeal(apiBase, changes as EintragInput)
    await reload({ key: open.key, id: meal.id })
    return meal.id
  }

  async function saveDay(date: string, changes: object): Promise<void> {
    await changeDay(apiBase, date, changes)
    await reload()
  }

  async function removeMeal(entry: Eintrag) {
    try {
      await deleteMeal(apiBase, entry.id)
    } catch {
      setBanner('write')
      return
    }
    await reload()
    setToast('deleted')
  }

  function importMerged(result: MergeResult): Promise<boolean> {
    return persist((d) => {
      // Merge again against the latest file state in case it changed meanwhile.
      const ids = new Set(d.eintraege.map((e) => e.id))
      const added = result.diary.eintraege.filter((e) => !ids.has(e.id))
      return { eintraege: [...d.eintraege, ...added], tage: { ...d.tage, ...result.diary.tage } }
    })
  }

  function editMeal(entry: Eintrag, focusSymptoms: boolean) {
    setOpen(({ key }) => ({ key: key + 1, entry, focusSymptoms }))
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
    <div className="foodie-ui">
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
          {texts.loadFailed} <code>make dev</code>, <code>make run</code> {texts.or} <code>foodie</code>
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
                  key={open.key}
                  initial={open.entry}
                  focusSymptoms={open.focusSymptoms}
                  onSave={saveMeal}
                  onDone={() => setTab('verlauf')}
                />
              ) : (
                <DayForm date={dayDate} stored={diary.tage[dayDate]} onDateChange={setDayDate} onSave={saveDay} />
              )}
            </>
          )}
          {tab === 'verlauf' && (
            <>
              <h2>{texts.history}</h2>
              <History diary={diary} onEdit={editMeal} onEditDay={editDay} onDelete={(e) => void removeMeal(e)} />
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
