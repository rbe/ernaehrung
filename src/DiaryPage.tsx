import type { SubsystemPageProps } from '@rbe/orgme-contract'
import { EmptyState, ErrorState, PageHead } from '@rbe/orgme-ui'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { EintragInput, EintragPatch, TagPatch } from '../shared/types'
import { changeDay, changeMeal, ConflictError, createMeal, deleteMeal, loadDiary, saveDiary } from './api'
import { Analysis } from './Analysis'
import { DataPanel } from './DataPanel'
import { DayForm } from './DayForm'
import { TEXTS, type DiaryTexts } from './DiaryPage.texts'
import { Guide } from './Guide'
import { History } from './History'
import { useTexts } from './language'
import { SignInLink } from './Login'
import { MealForm } from './MealForm'
import { Seg } from './controls'
import { changedFields, contentOf, type MealContent } from './mealContent'
import { blankMeal, today, type Eintrag, type Tag, type Tagebuch } from './model'
import { COMMON } from './planer/common.texts'
import { isLoginSilent, isSignedOut, problemText } from './planer/problemText'
import type { MergeResult } from './transfer'
import { mayLeave, type Autosave } from './useAutosave'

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
  const [loadError, setLoadError] = useState<unknown>(undefined)
  const [banner, setBanner] = useState<Problem>('')
  const [tab, setTabState] = useState<TabId>(tabFromHash)
  const [mode, setMode] = useState<Mode>('meal')
  const [open, setOpen] = useState<OpenMeal>(() => ({ key: 0, entry: blankMeal(), focusSymptoms: false }))
  const [dayDate, setDayDate] = useState(today())
  const [toast, setToast] = useState<Toast>('')
  const revision = useRef('')
  const current = useRef<Tagebuch | null>(null)
  const chain = useRef<Promise<unknown>>(Promise.resolve())
  /** The meal or the day that is open. */
  const form = useRef<Autosave>(null)
  /** A new meal whose request had no answer, and the meals before it. */
  const unsure = useRef<{ key: number; meal: MealContent; before: Set<string> } | null>(null)

  /** Loads the diary, or resolves to undefined. `saved` names the entry that the form with this key just stored. */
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
        setLoadError(undefined)
        setBanner('')
        return file.data
      } catch (error) {
        setLoadError(error)
        return undefined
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
    async function onHash() {
      const next = tabFromHash()
      if (await mayLeave(form)) showTab(next)
      else history.replaceState(null, '', '#eintragen')
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [showTab])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 2200)
    return () => clearTimeout(timer)
  }, [toast])

  async function setTab(next: TabId) {
    if (!(await mayLeave(form))) return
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

  async function saveMeal(id: string, changes: Partial<MealContent>) {
    // The server checks each value. The form offers only values of the contract.
    const meal = id ? await changeMeal(apiBase, id, changes as EintragPatch) : await addMeal(changes as MealContent)
    const file = await reload({ key: open.key, id: meal.id })
    return { id: meal.id, entry: file?.eintraege.find((entry) => entry.id === meal.id) }
  }

  /** Creates a meal. After a request without an answer it looks first whether the meal is there already. */
  async function addMeal(meal: MealContent): Promise<{ id: string }> {
    const earlier = unsure.current
    if (earlier?.key === open.key) {
      const { data } = await loadDiary(apiBase)
      const found = data.eintraege.find(
        (entry) =>
          !earlier.before.has(entry.id) && Object.keys(changedFields(contentOf(entry), earlier.meal)).length === 0,
      )
      unsure.current = null
      if (found) return changeMeal(apiBase, found.id, meal as EintragPatch)
    }
    const before = new Set(current.current?.eintraege.map((entry) => entry.id))
    unsure.current = { key: open.key, meal, before }
    const created = await createMeal(apiBase, meal as EintragInput)
    unsure.current = null
    return created
  }

  async function saveDay(date: string, changes: Partial<Tag>) {
    await changeDay(apiBase, date, changes as TagPatch)
    const file = await reload()
    return file?.tage[date]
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

  async function changeMode(next: Mode) {
    if (await mayLeave(form)) setMode(next)
  }

  function editDay(date: string) {
    setDayDate(date)
    setMode('day')
    void setTab('eintragen')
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
            onClick={() => void setTab(id)}
          >
            {texts.tabs[id]}
          </button>
        ))}
      </nav>

      {loadError !== undefined && (
        <ErrorState onRetry={() => void reload()} retryLabel={texts.retry}>
          <LoadProblem error={loadError} />
        </ErrorState>
      )}
      {banner && (
        <ErrorState onRetry={() => void reload()} retryLabel={texts.reload}>
          {texts.problems[banner]}
        </ErrorState>
      )}

      {!diary && loadError === undefined && <EmptyState>{texts.loading}</EmptyState>}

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
                onChange={(v) => void changeMode(v as Mode)}
              />
              {mode === 'meal' ? (
                <MealForm
                  key={open.key}
                  initial={open.entry}
                  focusSymptoms={open.focusSymptoms}
                  onSave={saveMeal}
                  onDone={() => void setTab('verlauf')}
                  saveRef={form}
                />
              ) : (
                <DayForm
                  date={dayDate}
                  stored={diary.tage[dayDate]}
                  onDateChange={setDayDate}
                  onSave={saveDay}
                  saveRef={form}
                />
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
            <DataPanel diary={diary} filePath={filePath} disabled={loadError !== undefined} onImport={importMerged} />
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

/** Says why the diary did not load, and offers the sign-in when it ended. */
function LoadProblem({ error }: { error: unknown }) {
  const texts = useTexts(TEXTS)
  const common = useTexts(COMMON)
  if (isSignedOut(error) || isLoginSilent(error))
    return (
      <>
        {problemText(error, common)}
        <SignInLink problem={error} />
      </>
    )
  return (
    <>
      {texts.loadFailed} <code>make dev</code>, <code>make run</code> {texts.or} <code>foodie</code>
      {texts.loadFailedEnd}
    </>
  )
}
