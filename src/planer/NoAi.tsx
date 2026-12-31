import { EmptyState } from '@rbe/orgme-ui'
import { useState } from 'react'
import type { AiState } from '../../shared/types'
import { useTexts } from '../language'
import { AI_TEXTS } from './ai.texts'
import { ActionBtn } from './parts'

type Missing = Exclude<AiState['state'], 'ready'>

function Remedy({ state }: { state: Missing }) {
  const texts = useTexts(AI_TEXTS)
  if (state === 'not-set-up')
    return (
      <p>
        {texts.setUpBefore} <a href="https://127.0.0.1:8451">https://127.0.0.1:8451</a> {texts.setUpAfter}
      </p>
    )
  if (state === 'not-started') return <p>{texts.start}</p>
  return null
}

/** Why there are no suggestions, and what the owner does about it. All else of the planner needs no AI. */
export function NoAi({ state, onRetry }: { state: Missing; onRetry: () => Promise<void> }) {
  const [checking, setChecking] = useState(false)
  const texts = useTexts(AI_TEXTS)

  async function check() {
    setChecking(true)
    await onRetry()
    setChecking(false)
  }

  return (
    <>
      <EmptyState>{texts.reason[state]}</EmptyState>
      <Remedy state={state} />
      <div className="ernaehrung-planer-row">
        <ActionBtn variant="secondary" busy={checking} onClick={() => void check()}>
          {texts.checkAgain}
        </ActionBtn>
      </div>
    </>
  )
}
