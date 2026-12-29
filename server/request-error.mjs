/** An error that a route answers with its own status and its own German text. */
export class RequestError extends Error {
  constructor(status, message) {
    super(message)
    this.name = 'RequestError'
    this.status = status
  }
}
