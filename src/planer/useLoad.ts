import { useCallback, useEffect, useRef, useState } from 'react'

type State<T> = { load: () => Promise<T>; data: T | undefined; error: unknown }

export type Loaded<T> = {
  data: T | undefined
  error: unknown
  /** Resolves when the new answer, or its error, is in the state. It does not reject. */
  reload: () => Promise<void>
}

/**
 * Calls load at the start, on each change of load, and on each reload. The last call wins. A change of
 * load drops the data, so that a page never shows one week under the name of another.
 */
export function useLoad<T>(load: () => Promise<T>): Loaded<T> {
  const [state, setState] = useState<State<T>>({ load, data: undefined, error: undefined })
  const latest = useRef(0)
  const shown = useRef(load)
  const reload = useCallback(async () => {
    // A late reload of what the page showed before must not replace what it shows now.
    if (shown.current !== load) return
    const turn = ++latest.current
    try {
      const data = await load()
      if (turn === latest.current) setState({ load, data, error: undefined })
    } catch (error) {
      // The data of the same load stays, so that a failed reload does not discard what the person edits.
      if (turn === latest.current)
        setState((before) => ({ load, data: before.load === load ? before.data : undefined, error }))
    }
  }, [load])
  useEffect(() => {
    shown.current = load
    void reload()
    return () => {
      latest.current++
    }
  }, [load, reload])
  const current = state.load === load
  return { data: current ? state.data : undefined, error: current ? state.error : undefined, reload }
}
