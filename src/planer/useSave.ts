import { useCallback, useRef, useState } from 'react'

export type Save = {
  pending: boolean
  /** What the last failed write threw, or undefined. */
  error: unknown
  /** Runs one write at a time. Resolves to true when the write succeeded. */
  run: (write: () => Promise<unknown>) => Promise<boolean>
}

export function useSave(): Save {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<unknown>(undefined)
  const busy = useRef(false)
  const run = useCallback(async (write: () => Promise<unknown>) => {
    if (busy.current) return false
    busy.current = true
    setPending(true)
    setError(undefined)
    try {
      await write()
      return true
    } catch (problem) {
      setError(problem)
      return false
    } finally {
      busy.current = false
      setPending(false)
    }
  }, [])
  return { pending, error, run }
}
