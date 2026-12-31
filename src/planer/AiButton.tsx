import type { BtnVariant } from '@rbe/orgme-ui'
import { useRef } from 'react'
import type { AiState } from '../../shared/types'
import { useLanguage, useTexts } from '../language'
import { AI_TEXTS } from './ai.texts'
import { aiReceiver } from './aiReceiver'
import { COMMON } from './common.texts'
import { ActionBtn } from './parts'
import { aiProblemText } from './problemText'
import type { AiAsk } from './useAiQuestion'

type Props = {
  ai: AiState
  label: string
  runningLabel: string
  question: AiAsk
  variant?: BtnVariant
  onAsk: () => void
}

/** The button that asks the AI, „Abbrechen" while it runs, who receives the question, and the failure. */
export function AiButton({ ai, label, runningLabel, question, variant, onAsk }: Props) {
  const start = useRef<HTMLButtonElement>(null)
  const language = useLanguage()
  const texts = useTexts(AI_TEXTS)
  const common = useTexts(COMMON)

  function cancel() {
    question.cancel()
    // „Abbrechen" goes away, so the focus goes back to the button that asked.
    start.current?.focus()
  }

  return (
    <>
      <ActionBtn ref={start} variant={variant} busy={question.pending} onClick={onAsk}>
        {question.pending ? runningLabel : label}
      </ActionBtn>
      {question.pending && (
        <ActionBtn variant="ghost" onClick={cancel}>
          {common.cancel}
        </ActionBtn>
      )}
      <span className="ui-sub">{texts.goesTo(aiReceiver(ai, language))}</span>
      {question.error !== undefined && (
        <span className="ernaehrung-planer-problem" role="alert">
          {aiProblemText(question.error, common)}
        </span>
      )}
    </>
  )
}
