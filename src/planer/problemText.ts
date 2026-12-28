import { ApiProblem } from './request'

export function problemText(error: unknown): string {
  return error instanceof ApiProblem ? error.message : 'Das hat nicht geklappt.'
}
