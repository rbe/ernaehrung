import { EmptyState } from '@rbe/orgme-ui'
import { useState } from 'react'
import type { AiState } from '../../shared/types'
import { ActionBtn } from './parts'

type Missing = Exclude<AiState['state'], 'ready'>

const REASON: Record<Missing, string> = {
  'not-set-up': 'Für den Essensplaner ist noch keine KI eingerichtet.',
  'not-started': 'Der KI-Dienst läuft nicht.',
  failed: 'Der KI-Dienst meldet einen Fehler. Der Grund steht im Protokoll des Servers.',
}

function Remedy({ state }: { state: Missing }) {
  if (state === 'not-set-up')
    return (
      <p>
        Mit OrgMe: unter Einstellungen → KI-Einstellungen. Ohne OrgMe: im Repository rbe/orgme-ai „make run“ starten und{' '}
        <a href="https://127.0.0.1:8451">https://127.0.0.1:8451</a> öffnen. Dort eine lokale KI einrichten, oder eine
        Cloud-KI und ihren Schalter für ernaehrung.
      </p>
    )
  if (state === 'not-started')
    return (
      <p>
        „make run“ startet ihn zusammen mit diesem Programm. Dafür muss sein Image da sein: im Repository rbe/orgme-ai
        mit „make setup“ und „make build“ bauen.
      </p>
    )
  return null
}

/** Why there are no suggestions, and what the owner does about it. All else of the planner needs no AI. */
export function NoAi({ state, onRetry }: { state: Missing; onRetry: () => Promise<void> }) {
  const [checking, setChecking] = useState(false)

  async function check() {
    setChecking(true)
    await onRetry()
    setChecking(false)
  }

  return (
    <>
      <EmptyState>{REASON[state]}</EmptyState>
      <Remedy state={state} />
      <div className="ernaehrung-planer-row">
        <ActionBtn variant="secondary" busy={checking} onClick={() => void check()}>
          Erneut prüfen
        </ActionBtn>
      </div>
    </>
  )
}
