import { useCallback, useEffect, useRef, useState } from 'react'

export type AiAsk = {
  pending: boolean
  /** The message of the last failed question, or empty. An abort by the person is no failure. */
  error: string
  /** Runs one question at a time. accept gets the answer only when the question was not aborted. */
  run: <T>(ask: (signal: AbortSignal) => Promise<T>, accept: (answer: T) => void) => Promise<void>
  cancel: () => void
}

/** One question to the AI of the shell at a time. Leaving the page aborts it. */
export function useAiQuestion(): AiAsk {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const running = useRef<AbortController | null>(null)
  useEffect(() => () => running.current?.abort(), [])

  const run = useCallback(async <T>(ask: (signal: AbortSignal) => Promise<T>, accept: (answer: T) => void) => {
    if (running.current) return
    const controller = new AbortController()
    running.current = controller
    setPending(true)
    setError('')
    try {
      const answer = await ask(controller.signal)
      if (!controller.signal.aborted) accept(answer)
    } catch (problem) {
      if (!controller.signal.aborted) setError(problem instanceof Error ? problem.message : 'Das hat nicht geklappt.')
    } finally {
      if (running.current === controller) {
        running.current = null
        setPending(false)
      }
    }
  }, [])

  const cancel = useCallback(() => {
    running.current?.abort()
    running.current = null
    setPending(false)
  }, [])

  return { pending, error, run, cancel }
}
