import type { Language } from '../language'
import type { AiState } from '../../shared/types'

type Missing = Exclude<AiState['state'], 'ready'>

const de = {
  receiver: {
    anthropic: 'Anthropic',
    ollama: 'Ollama',
    'openai-compat': 'den OpenAI-kompatiblen Server',
  } as Record<string, string>,
  unknownReceiver: 'den KI-Anbieter',
  outside: ', außerhalb dieses Rechners',
  goesTo: (receiver: string) => `Die Anfrage geht an ${receiver}.`,
  reason: {
    'not-set-up': 'Für den Essensplaner ist noch keine KI eingerichtet.',
    'not-started': 'Der KI-Dienst läuft nicht.',
    failed: 'Der KI-Dienst meldet einen Fehler. Der Grund steht im Protokoll des Servers.',
  } as Record<Missing, string>,
  setUpBefore:
    'Mit OrgMe: unter Einstellungen → KI-Einstellungen. Ohne OrgMe: im Repository rbe/orgme-ai „make run“ starten und',
  setUpAfter: 'öffnen. Dort eine lokale KI einrichten, oder eine Cloud-KI und ihren Schalter für ernaehrung.',
  start:
    '„make run“ startet ihn zusammen mit diesem Programm. Dafür muss sein Image da sein: im Repository rbe/orgme-ai mit „make setup“ und „make build“ bauen.',
  checkAgain: 'Erneut prüfen',
}

type AiTexts = typeof de

const en: AiTexts = {
  receiver: { anthropic: 'Anthropic', ollama: 'Ollama', 'openai-compat': 'the OpenAI-compatible server' },
  unknownReceiver: 'the AI provider',
  outside: ', outside this computer',
  goesTo: (receiver) => `The question goes to ${receiver}.`,
  reason: {
    'not-set-up': 'No AI is set up for the meal planner yet.',
    'not-started': 'The AI service is not running.',
    failed: 'The AI service reports an error. The server log says why.',
  },
  setUpBefore: 'With OrgMe: go to Settings → AI settings. Without OrgMe: run “make run” in rbe/orgme-ai and open',
  setUpAfter: 'There, set up a local AI, or a cloud AI and its switch for ernaehrung.',
  start:
    '“make run” starts it together with this program. Its image must exist: build it in rbe/orgme-ai with “make setup” and “make build”.',
  checkAgain: 'Check again',
}

export const AI_TEXTS: Record<Language, AiTexts> = { de, en }
