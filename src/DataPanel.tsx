import { useRef, useState } from 'react'
import { today, type Tagebuch } from './model'
import { fromCsv, fromJson, mergeDiaries, toCsv, toJson, type MergeResult } from './transfer'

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

type Props = {
  diary: Tagebuch
  filePath: string
  disabled: boolean
  onImport: (result: MergeResult) => Promise<boolean>
}

export function DataPanel({ diary, filePath, disabled, onImport }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function importFile(file: File) {
    setMessage('')
    setError('')
    try {
      const text = await file.text()
      const parsed = /\.json$/i.test(file.name) || text.trimStart().startsWith('{') ? fromJson(text) : fromCsv(text)
      const merged = mergeDiaries(diary, parsed.diary)
      if (!merged.added && !merged.days) {
        setMessage(`Nichts Neues: ${merged.duplicates} Mahlzeiten sind schon im Tagebuch.`)
        return
      }
      const ok = await onImport(merged)
      if (!ok) {
        setError('Übernehmen hat nicht geklappt. Das Tagebuch ist unverändert.')
        return
      }
      const parts = [`${merged.added} Mahlzeiten übernommen`]
      if (merged.days) parts.push(`${merged.days} Tage ergänzt`)
      if (merged.duplicates) parts.push(`${merged.duplicates} schon vorhanden`)
      if (parsed.skipped) parts.push(`${parsed.skipped} Zeilen ohne gültiges Datum übersprungen`)
      if (parsed.unknownLabels.length) parts.push(`unbekannte Angaben ignoriert: ${parsed.unknownLabels.join(', ')}`)
      setMessage(`${parts.join(', ')}.`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Die Datei ließ sich nicht lesen.')
    }
  }

  return (
    <div className="stack">
      <div className="block">
        <h2>Speicherort</h2>
        <p>
          Das Tagebuch liegt in <code className="mono">{filePath || '…'}</code> auf diesem Rechner.
        </p>
        <p className="hint">Git ignoriert den Ordner data. Im Repository liegt nur das Programm.</p>
      </div>

      <div className="block">
        <h2>Exportieren</h2>
        <p className="hint">CSV öffnet sich in Excel oder Numbers. JSON enthält alles und eignet sich zur Sicherung.</p>
        <div className="row-actions">
          <button
            type="button"
            className="btn ghost"
            onClick={() => download(`vertraeglichkeitstagebuch-${today()}.csv`, toCsv(diary), 'text/csv;charset=utf-8')}
          >
            Als CSV speichern
          </button>
          <button
            type="button"
            className="btn ghost"
            onClick={() => download(`vertraeglichkeitstagebuch-${today()}.json`, toJson(diary), 'application/json')}
          >
            Als JSON speichern
          </button>
        </div>
      </div>

      <div className="block">
        <h2>Importieren</h2>
        <p className="hint">
          Nimmt den CSV-Export aus dem Claude-Artefakt oder eine JSON-Sicherung dieser App. Mahlzeiten, die schon da
          sind, werden übersprungen. Nichts wird gelöscht.
        </p>
        <div className="row-actions">
          <button type="button" className="btn" disabled={disabled} onClick={() => fileRef.current?.click()}>
            Datei wählen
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
        {message && (
          <p className="ok" role="status">
            {message}
          </p>
        )}
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  )
}
