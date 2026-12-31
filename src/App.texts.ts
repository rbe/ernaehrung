import type { Language } from './language'

const de = { openMenu: 'Menü öffnen', closeMenu: 'Menü schließen', navigation: 'Navigation' }

export const TEXTS: Record<Language, typeof de> = {
  de,
  en: { openMenu: 'Open menu', closeMenu: 'Close menu', navigation: 'Navigation' },
}
