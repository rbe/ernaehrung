import type { SubsystemLanguage } from '@rbe/orgme-contract'
import { createContext, useContext, useState } from 'react'

export type Language = SubsystemLanguage

export const LANGUAGES: { code: Language; name: string }[] = [
  { code: 'de', name: 'Deutsch' },
  { code: 'en', name: 'English' },
]

const STORAGE_KEY = 'ernaehrung.language'

function isLanguage(value: unknown): value is Language {
  return value === 'de' || value === 'en'
}

/** The language of the own application: the stored choice, else the language of the browser. */
export function initialLanguage(): Language {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (isLanguage(stored)) return stored
  return navigator.language.toLowerCase().startsWith('de') ? 'de' : 'en'
}

/** The language of the own application and the function that changes and stores it. */
export function useOwnLanguage(): [Language, (next: Language) => void] {
  const [language, setLanguage] = useState(initialLanguage)
  function choose(next: Language) {
    localStorage.setItem(STORAGE_KEY, next)
    setLanguage(next)
  }
  return [language, choose]
}

const LanguageContext = createContext<Language>('de')
export const LanguageProvider = LanguageContext.Provider

/** The language that the shell chose for this page. */
export function useLanguage(): Language {
  return useContext(LanguageContext)
}

/** The texts of one part of a page, in the language of the page. */
export function useTexts<T>(texts: Record<Language, T>): T {
  return texts[useLanguage()]
}
