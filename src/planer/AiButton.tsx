import type { BtnVariant } from '@rbe/orgme-ui'
import { useRef } from 'react'
import { ActionBtn } from './parts'
import type { AiAsk } from './useAiQuestion'

type Props = { label: string; runningLabel: string; question: AiAsk; variant?: BtnVariant; onAsk: () => void }

/** The button that asks the AI, „Abbrechen" while it runs, and the failure beside them. */
export function AiButton({ label, runningLabel, question, variant, onAsk }: Props) {
  const start = useRef<HTMLButtonElement>(null)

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
          Abbrechen
        </ActionBtn>
      )}
      {question.error && (
        <span className="ernaehrung-planer-problem" role="alert">
          {question.error}
        </span>
      )}
    </>
  )
}
