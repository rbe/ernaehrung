import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type RefObject } from 'react'

/** A change goes out this long after the last key or click. */
const QUIET_MS = 600

export type Autosave = {
  /** invalid: the form holds nothing that may be stored. idle: nothing changed yet. */
  phase: 'idle' | 'invalid' | 'saving' | 'saved' | 'failed'
  /** What the last failed write threw, or undefined. */
  error: unknown
  /** The form holds something that no further waiting stores: its write failed, or it is not valid. */
  stuck: boolean
  /** Writes a waiting change now. Resolves to false when the form still holds something that is not stored. */
  flush: () => Promise<boolean>
  /** For a field that loses the focus: as flush, but a failed write waits for the person. */
  onBlur: () => void
  /** Gives up what is not stored, before the form closes. */
  discard: () => void
}

type Options<T> = {
  /** Writes at once when the window goes away, in place of `write`. It must be safe to send twice. */
  leave?: (value: T) => Promise<unknown>
  /** What the person typed, for a form that is not valid from the start. */
  typed?: unknown
  /** Lets the page around the form ask whether it may go (mayLeave). */
  ref?: RefObject<Autosave | null>
}

/** Whether the form behind `ref` may go: there is none, or everything in it is stored. */
export async function mayLeave(ref: RefObject<Autosave | null>): Promise<boolean> {
  return (await ref.current?.flush()) ?? true
}

/**
 * Stores `value` shortly after it changed (docs/adr/ADR-2027-01-01-x5z.md). null is a form that is not valid, and
 * is never written. The first value counts as stored. One write runs at a time, and the last value wins.
 */
export function useAutosave<T>(
  value: T | null,
  write: (value: T) => Promise<unknown>,
  { leave, typed = value, ref }: Options<T> = {},
): Autosave {
  const now = { value, key: JSON.stringify(value), typedKey: JSON.stringify(typed), write, leave }
  const { key, typedKey } = now
  const [stored, setStored] = useState({ key, typedKey })
  const [wrote, setWrote] = useState(false)
  const [failure, setFailure] = useState<{ error: unknown } | null>(null)
  const latest = useRef(now)
  const settled = useRef(stored)
  const sending = useRef('')
  const running = useRef<Promise<boolean> | null>(null)
  const discarded = useRef(false)
  useLayoutEffect(() => {
    latest.current = now
  })

  const flush = useCallback(() => {
    async function storeLatest(): Promise<boolean> {
      while (latest.current.value !== null && latest.current.key !== settled.current.key) {
        if (discarded.current) return true
        const sent = latest.current
        sending.current = sent.key
        try {
          await sent.write(sent.value as T)
        } catch (error) {
          setFailure({ error })
          return discarded.current
        }
        settled.current = { key: sent.key, typedKey: sent.typedKey }
        setStored(settled.current)
        setWrote(true)
        setFailure(null)
      }
      return discarded.current || latest.current.value !== null || latest.current.typedKey === settled.current.typedKey
    }
    running.current ??= storeLatest().finally(() => (running.current = null))
    return running.current
  }, [])

  const waiting = value !== null && key !== stored.key
  useEffect(() => {
    if (!waiting) return
    const timer = setTimeout(() => void flush(), QUIET_MS)
    return () => clearTimeout(timer)
  }, [waiting, key, flush])

  // A page of a shell goes away with its component, and a page of its own with the window.
  useEffect(() => {
    function leavePage() {
      const { value: last, key: lastKey, leave: send } = latest.current
      if (last === null || lastKey === settled.current.key || discarded.current) return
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
  const stuck = failed || (value === null && typedKey !== stored.typedKey)
  useEffect(() => {
    function warn(event: BeforeUnloadEvent) {
      // Without `leave`, a change that came during a write cannot go out any more.
      const isBehind = running.current !== null && latest.current.key !== sending.current && !latest.current.leave
      if (stuck || isBehind) event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [stuck])

  function phaseNow(): Autosave['phase'] {
    if (failed) return 'failed'
    if (value === null) return 'invalid'
    if (waiting) return 'saving'
    return wrote ? 'saved' : 'idle'
  }
  const save: Autosave = {
    phase: phaseNow(),
    error: failed ? failure.error : undefined,
    stuck,
    flush,
    onBlur: () => void (failed || flush()),
    discard: () => (discarded.current = true),
  }
  useImperativeHandle(ref, () => save)
  return save
}
