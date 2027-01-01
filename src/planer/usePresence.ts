import { useCallback, useRef, useState } from 'react'
import type { Presence } from '../../shared/types'
import { usePlanner } from './page'

export type PresenceChoice = {
  date: string
  personId: string
  /** What is stored for the person on that day. */
  stored: Presence | undefined
  /** An empty text removes the presence. */
  flatId: string
}

export type PresenceSave = {
  /** What the last failed write threw, until each failed choice is stored. */
  save: { error: unknown }
  choose: (choice: PresenceChoice) => void
  /** Stores the choices again whose write failed. */
  retry: () => void
}

/** Stores who is where, one choice after the other. */
export function usePresence(reload: () => Promise<void>): PresenceSave {
  const api = usePlanner()
  const [error, setError] = useState<unknown>(undefined)
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  // The trip and the origin belong to the flat. They come back when the person chooses the flat again.
  const known = useRef(new Map<string, Presence>())
  const failed = useRef(new Map<string, PresenceChoice>())

  const choose = useCallback(
    (choice: PresenceChoice) => {
      const { date, personId, stored, flatId } = choice
      const cell = `${date} ${personId}`
      failed.current.delete(cell)
      const keyOf = (flat: string) => `${cell} ${flat}`
      if (stored) known.current.set(keyOf(stored.flatId), stored)
      const before = known.current.get(keyOf(flatId))
      const write = () =>
        flatId
          ? api.setPresence(date, personId, {
              flatId,
              tripId: before?.tripId,
              travelOriginFlatId: before?.travelOriginFlatId,
            })
          : api.deletePresence(date, personId)
      queue.current = queue.current.then(async () => {
        try {
          await write()
        } catch (problem) {
          failed.current.set(cell, choice)
          setError(problem)
        }
        if (failed.current.size === 0) setError(undefined)
        await reload()
      })
    },
    [api, reload],
  )
  const retry = useCallback(() => [...failed.current.values()].forEach(choose), [choose])
  return { save: { error }, choose, retry }
}
