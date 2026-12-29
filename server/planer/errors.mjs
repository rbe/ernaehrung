import { RequestError } from '../request-error.mjs'

/** An error that the planner answers with its own status and its own German text. */
export class PlannerError extends RequestError {
  constructor(status, message) {
    super(status, message)
    this.name = 'PlannerError'
  }
}
