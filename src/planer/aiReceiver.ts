import type { AiState } from '../../shared/types'
import { AI_TEXTS } from './ai.texts'
import type { Language } from '../language'

/** „Ollama (localhost:11434)". A host outside this machine is named as such. */
export function aiReceiver({ provider, host, external }: AiState, language: Language): string {
  const texts = AI_TEXTS[language]
  const name = texts.receiver[provider ?? ''] ?? texts.unknownReceiver
  return `${name} (${host}${external ? texts.outside : ''})`
}
