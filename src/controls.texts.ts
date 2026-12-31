import type { Language } from './language'

const de = { levels: ['keine', 'leicht', 'mittel', 'stark'] }

export const TEXTS: Record<Language, typeof de> = {
  de,
  en: { levels: ['none', 'mild', 'moderate', 'strong'] },
}
