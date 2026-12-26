/** An error that the planner answers with its own status and its own German text. */
export class PlannerError extends Error {
  constructor(status, message) {
    super(message)
    this.name = 'PlannerError'
    this.status = status
  }
}
