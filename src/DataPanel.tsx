import { useRef, useState } from 'react'
import { TEXTS, type DataTexts } from './DataPanel.texts'
import { useTexts } from './language'
import { today, type Tagebuch } from './model'
import { fromCsv, fromJson, ImportError, mergeDiaries, toCsv, toJson, type MergeResult } from './transfer'
import { TEXTS as IMPORT_TEXTS, type ImportProblem } from './transfer.texts'

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

type Outcome =
  | { kind: 'nothingNew'; duplicates: number }
  | { kind: 'imported'; added: number; days: number; duplicates: number; skipped: number; unknown: string[] }

type Failure =
  { kind: 'refused' } | { kind: 'problem'; problem: ImportProblem } | { kind: 'unreadable'; message: string }

function outcomeText(outcome: Outcome, texts: DataTexts): string {
  if (outcome.kind === 'nothingNew') return texts.nothingNew(outcome.duplicates)
  const parts = [texts.added(outcome.added)]
  if (outcome.days) parts.push(texts.days(outcome.days))
  if (outcome.duplicates) parts.push(texts.duplicates(outcome.duplicates))
  if (outcome.skipped) parts.push(texts.skipped(outcome.skipped))
  if (outcome.unknown.length) parts.push(texts.unknown(outcome.unknown.join(', ')))
  return `${parts.join(', ')}.`
}

function failureOf(error: unknown): Failure {
  if (error instanceof ImportError) return { kind: 'problem', problem: error.problem }
  return { kind: 'unreadable', message: error instanceof Error ? error.message : '' }
}

type Props = {
  diary: Tagebuch
  filePath: string
  disabled: boolean
  onImport: (result: MergeResult) => Promise<boolean>
}

export function DataPanel({ diary, filePath, disabled, onImport }: Props) {
  const texts = useTexts(TEXTS)
  const problems = useTexts(IMPORT_TEXTS)
  const fileRef = useRef<HTMLInputElement>(null)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [failure, setFailure] = useState<Failure | null>(null)

  async function importFile(file: File) {
    setOutcome(null)
    setFailure(null)
    try {
      const text = await file.text()
      const parsed = /\.json$/i.test(file.name) || text.trimStart().startsWith('{') ? fromJson(text) : fromCsv(text)
      const merged = mergeDiaries(diary, parsed.diary)
      const { added, days, duplicates } = merged
      if (!added && !days) {
        setOutcome({ kind: 'nothingNew', duplicates })
        return
      }
      if (!(await onImport(merged))) {
        setFailure({ kind: 'refused' })
        return
      }
      const { skipped, unknownLabels: unknown } = parsed
      setOutcome({ kind: 'imported', added, days, duplicates, skipped, unknown })
    } catch (error) {
      setFailure(failureOf(error))
    }
  }

  function failureText(shown: Failure): string {
    if (shown.kind === 'refused') return texts.refused
    if (shown.kind === 'problem') return problems[shown.problem]
    return shown.message || texts.unreadable
  }

  return (
    <div className="stack">
      <div className="ui-card">
        <h2>{texts.storage}</h2>
        <p>
          {texts.storedAt} <code>{filePath || '…'}</code> {texts.onThisComputer}
        </p>
        <p className="hint">{texts.gitHint}</p>
      </div>

      <div className="ui-card">
        <h2>{texts.exportHeading}</h2>
        <p className="hint">{texts.exportHint}</p>
        <div className="row-actions">
          <button
            type="button"
            className="ui-btn ui-btn--secondary"
            onClick={() => download(`vertraeglichkeitstagebuch-${today()}.csv`, toCsv(diary), 'text/csv;charset=utf-8')}
          >
            {texts.saveCsv}
          </button>
          <button
            type="button"
            className="ui-btn ui-btn--secondary"
            onClick={() => download(`vertraeglichkeitstagebuch-${today()}.json`, toJson(diary), 'application/json')}
          >
            {texts.saveJson}
          </button>
        </div>
      </div>

      <div className="ui-card">
        <h2>{texts.importHeading}</h2>
        <p className="hint">{texts.importHint}</p>
        <div className="row-actions">
          <button
            type="button"
            className="ui-btn ui-btn--primary"
            disabled={disabled}
            onClick={() => fileRef.current?.click()}
          >
            {texts.chooseFile}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.json,text/csv,application/json"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) void importFile(file)
            }}
          />
        </div>
        {outcome && (
          <p className="ok" role="status">
            {outcomeText(outcome, texts)}
          </p>
        )}
        {failure && (
          <p className="err" role="alert">
            {failureText(failure)}
          </p>
        )}
      </div>
    </div>
  )
}
