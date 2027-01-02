import { useEffect, useState } from 'react'
import { SIGNED_OUT_EVENT } from './signedOut'
import { useLanguage, type Language } from './language'
import { isSignedOut } from './planer/problemText'

const TEXTS = {
  de: {
    signOut: 'Abmelden',
    ended: 'Deine Anmeldung ist beendet. Was noch nicht gespeichert ist, bleibt in diesem Fenster.',
    signIn: 'In einem neuen Tab anmelden',
    after: 'Danach hier noch einmal speichern oder laden.',
  },
  en: {
    signOut: 'Sign out',
    ended: 'Your sign-in ended. What is not saved yet stays in this window.',
    signIn: 'Sign in in a new tab',
    after: 'After that, save or load here again.',
  },
}

/** The address of the login service. The server writes it into the page when it uses one. */
function loginService(): string | null {
  return document.querySelector<HTMLMetaElement>('meta[name="login-service"]')?.content ?? null
}

/** The link to the page where the owner signs out of this browser or of all browsers. */
export function SignOutLink({ language }: { language: Language }) {
  const address = loginService()
  return address ? <a href={address}>{TEXTS[language].signOut}</a> : null
}

/** The link to sign in again, beside a problem that says so. A dialog covers the notice of the page. */
export function SignInLink({ problem }: { problem: unknown }) {
  const language = useLanguage()
  if (!isSignedOut(problem) || !loginService()) return null
  return (
    <>
      {' '}
      <NewTabSignIn language={language} />
    </>
  )
}

function NewTabSignIn({ language, onClick }: { language: Language; onClick?: () => void }) {
  return (
    <a href="/login" target="_blank" rel="noopener" onClick={onClick}>
      {TEXTS[language].signIn}
    </a>
  )
}

/** Says that the sign-in ended while a page is open, so that no change gets lost. */
export function SignedOutNotice({ language }: { language: Language }) {
  const [signedOut, setSignedOut] = useState(false)
  useEffect(() => {
    const show = () => setSignedOut(true)
    window.addEventListener(SIGNED_OUT_EVENT, show)
    return () => window.removeEventListener(SIGNED_OUT_EVENT, show)
  }, [])
  if (!signedOut || !loginService()) return null
  const t = TEXTS[language]
  return (
    <p role="alert">
      {t.ended} <NewTabSignIn language={language} onClick={() => setSignedOut(false)} />
      {'. '}
      {t.after}
    </p>
  )
}
