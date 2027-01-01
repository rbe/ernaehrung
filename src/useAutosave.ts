import { useCallback, useEffect, useRef, useState } from 'react'

/** A change goes out this long after the last key or click. */
const QUIET_MS = 600

export type Autosave = {
  /** invalid: the form holds nothing that may be stored. idle: nothing changed yet. */
  phase: 'idle' | 'invalid' | 'saving' | 'saved' | 'failed'
  /** What the last failed write threw, or undefined. */
  error: unknown
  /** Writes a waiting change now. Resolves to false when a valid change is not stored. */
  flush: () => Promise<boolean>
}

type Options<T> = {
  /** Writes at once when the window goes away, in place of `write`. It must be safe to send twice. */
  leave?: (value: T) => Promise<unknown>
}

/**
 * Stores `value` shortly after it changed (docs/adr/ADR-2027-01-01-x5z.md). null is a form that is not valid, and
 * is never written. The first value counts as stored. One write runs at a time, and the last value wins.
 */
export function useAutosave<T>(
  value: T | null,
  write: (value: T) => Promise<unknown>,
  { leave }: Options<T> = {},
): Autosave {
  const key = JSON.stringify(value)
  const [storedKey, setStoredKey] = useState(key)
  const [wrote, setWrote] = useState(false)
  const [failure, setFailure] = useState<{ error: unknown } | null>(null)
  const latest = useRef({ value, key, write, leave })
  const stored = useRef(key)
  const running = useRef<Promise<boolean> | null>(null)
  useEffect(() => {
    latest.current = { value, key, write, leave }
  })

  const flush = useCallback(() => {
    async function storeLatest(): Promise<boolean> {
      while (latest.current.value !== null && latest.current.key !== stored.current) {
        const sent = latest.current
        try {
          await sent.write(sent.value as T)
        } catch (error) {
          setFailure({ error })
          return false
        }
        stored.current = sent.key
        setStoredKey(sent.key)
        setWrote(true)
        setFailure(null)
      }
      return true
    }
    running.current ??= storeLatest().finally(() => (running.current = null))
    return running.current
  }, [])

  const waiting = value !== null && key !== storedKey
  useEffect(() => {
    if (!waiting) return
    const timer = setTimeout(() => void flush(), QUIET_MS)
    return () => clearTimeout(timer)
  }, [waiting, key, flush])

  // A page of a shell goes away with its component, and a page of its own with the window.
  useEffect(() => {
    function leavePage() {
      const { value: last, key: lastKey, leave: send } = latest.current
      if (last === null || lastKey === stored.current) return
      // Nobody is there any more who could read an error.
      if (send) send(last).catch(() => {})
      else void flush()
    }
    window.addEventListener('pagehide', leavePage)
    return () => {
      window.removeEventListener('pagehide', leavePage)
      void flush()
    }
  }, [flush])

  const failed = failure !== null && waiting
  useEffect(() => {
    if (!failed) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [failed])

  function phaseNow(): Autosave['phase'] {
    if (failed) return 'failed'
    if (value === null) return 'invalid'
    if (waiting) return 'saving'
    return wrote ? 'saved' : 'idle'
  }
  return { phase: phaseNow(), error: failed ? failure.error : undefined, flush }
}
