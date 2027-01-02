import type { CommonTexts } from './common.texts'
import { ApiProblem } from './request'

/** What a page says about a failed call. A message of the server stays as it is. */
export function problemText(error: unknown, texts: CommonTexts): string {
  if (!(error instanceof ApiProblem)) return texts.failed
  if (error.message === 'unauthorized') return texts.signedOut
  if (error.message === 'login-service-silent') return texts.loginSilent
  if (error.fromServer) return error.message
  return error.status === 0 ? texts.noAnswer : texts.serverError(error.status)
}

/** What a page says about a failed question to the AI, which can also fail in the job of the server. */
export function aiProblemText(error: unknown, texts: CommonTexts): string {
  if (error instanceof ApiProblem) return problemText(error, texts)
  return error instanceof Error && error.message ? error.message : texts.failed
}
