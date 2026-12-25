import { useCallback, useRef, useState } from 'react'
import { problemText } from './problemText'

export type Save = {
  pending: boolean
  /** The German text of the last failed write, or empty. */
  error: string
  /** Runs one write at a time. Resolves to true when the write succeeded. */
  run: (write: () => Promise<unknown>) => Promise<boolean>
}

export function useSave(): Save {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const busy = useRef(false)
  const run = useCallback(async (write: () => Promise<unknown>) => {
    if (busy.current) return false
    busy.current = true
    setPending(true)
    setError('')
    try {
      await write()
      return true
    } catch (problem) {
      setError(problemText(problem))
      return false
    } finally {
      busy.current = false
      setPending(false)
    }
  }, [])
  return { pending, error, run }
}
