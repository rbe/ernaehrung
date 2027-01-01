import { useEffect } from 'react'

/** Loads again when the person comes back to the page, from another tab or with the button to go back. */
export function useReloadOnReturn(reload: () => Promise<void>): void {
  useEffect(() => {
    function onReturn() {
      if (document.visibilityState === 'visible') void reload()
    }
    function onShow(event: PageTransitionEvent) {
      if (event.persisted) void reload()
    }
    document.addEventListener('visibilitychange', onReturn)
    window.addEventListener('pageshow', onShow)
    return () => {
      document.removeEventListener('visibilitychange', onReturn)
      window.removeEventListener('pageshow', onShow)
    }
  }, [reload])
}
