import { useCallback, useRef } from 'react'
import type { Presence } from '../../shared/types'
import { usePlanner } from './page'
import { useSave, type Save } from './useSave'

export type PresenceChoice = {
  date: string
  personId: string
  /** What is stored for the person on that day. */
  stored: Presence | undefined
  /** An empty text removes the presence. */
  flatId: string
}

/** Stores who is where, one choice after the other. */
export function usePresence(reload: () => Promise<void>): { save: Save; choose: (choice: PresenceChoice) => void } {
  const api = usePlanner()
  const save = useSave()
  const { run } = save
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  // The trip and the origin belong to the flat. They come back when the person chooses the flat again.
  const known = useRef(new Map<string, Presence>())

  const choose = useCallback(
    ({ date, personId, stored, flatId }: PresenceChoice) => {
      const keyOf = (flat: string) => `${date} ${personId} ${flat}`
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
      queue.current = queue.current.then(() => run(() => write().finally(reload)))
    },
    [api, run, reload],
  )
  return { save, choose }
}
