import type { AiState } from '../../shared/types'

/** Who receives a question, as the object of „an …". */
const RECEIVER: Record<string, string> = {
  anthropic: 'Anthropic',
  ollama: 'Ollama',
  'openai-compat': 'den OpenAI-kompatiblen Server',
}

/** „Ollama (localhost:11434)". A host outside this machine is named as such. */
export function aiReceiver({ provider, host, external }: AiState): string {
  const name = RECEIVER[provider ?? ''] ?? 'den KI-Anbieter'
  return `${name} (${host}${external ? ', außerhalb dieses Rechners' : ''})`
}
