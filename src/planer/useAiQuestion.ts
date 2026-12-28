import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiProblem } from './request'

export type AiAsk = {
  pending: boolean
  /** The message of the last failed question, or empty. An abort by the person is no failure. */
  error: string
  /** Runs one question at a time. accept gets the answer only when the question was not aborted. */
  run: <T>(ask: (signal: AbortSignal) => Promise<T>, accept: (answer: T) => void) => Promise<void>
  cancel: () => void
}

/** The question would go to another host than the page shows. */
const isOtherReceiver = (problem: unknown) => problem instanceof ApiProblem && problem.status === 409

/**
 * One question to the AI at a time. Leaving the page aborts it. reloadAi reads the state of the AI again when the
 * server refused the question because the settings changed.
 */
export function useAiQuestion(reloadAi: () => Promise<void>): AiAsk {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const running = useRef<AbortController | null>(null)
  useEffect(() => () => running.current?.abort(), [])

  const run = useCallback(
    async <T>(ask: (signal: AbortSignal) => Promise<T>, accept: (answer: T) => void) => {
      if (running.current) return
      const controller = new AbortController()
      running.current = controller
      setPending(true)
      setError('')
      try {
        const answer = await ask(controller.signal)
        if (!controller.signal.aborted) accept(answer)
      } catch (problem) {
        if (controller.signal.aborted) return
        setError(problem instanceof Error ? problem.message : 'Das hat nicht geklappt.')
        if (isOtherReceiver(problem)) await reloadAi()
      } finally {
        if (running.current === controller) {
          running.current = null
          setPending(false)
        }
      }
    },
    [reloadAi],
  )

  const cancel = useCallback(() => {
    running.current?.abort()
    running.current = null
    setPending(false)
  }, [])

  return { pending, error, run, cancel }
}
