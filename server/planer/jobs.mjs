import { randomUUID } from 'node:crypto'
import { PlannerError } from './errors.mjs'

// Work that can take longer than one request (rule 4 of ADR-0001 of rbe/orgme-contract). The jobs are only in memory.

const MAX_RUNNING = 4
const KEPT_MS = 10 * 60_000
// A page asks each second. A browser slows the timers of a hidden tab down to one a minute.
const UNWATCHED_MS = 5 * 60_000
const SWEEP_MS = 30_000

/** The jobs of one planner. `failureText` gives the text that a person reads for an error. */
export function createJobs(failureText) {
  const jobs = new Map()

  function forget(id) {
    jobs.get(id).stop.abort()
    jobs.delete(id)
  }

  /** Stops each running job that no page asks for any more, and forgets each job that ended long ago. */
  function sweep() {
    for (const [id, { endedAt, seenAt }] of jobs) {
      const old = endedAt === null ? Date.now() - seenAt > UNWATCHED_MS : Date.now() - endedAt > KEPT_MS
      if (old) forget(id)
    }
  }
  // The timer does not keep the program alive.
  setInterval(sweep, SWEEP_MS).unref()

  function assertFree() {
    const running = [...jobs.values()].filter((job) => job.endedAt === null)
    if (running.length >= MAX_RUNNING) {
      throw new PlannerError(429, 'Es laufen schon mehrere Anfragen an die KI. Bitte warten, bis eine fertig ist.')
    }
  }

  async function run(job, work) {
    try {
      Object.assign(job.state, { result: await work(job.stop.signal), state: 'done' })
    } catch (error) {
      // Nobody asks for a stopped job again.
      if (!job.stop.signal.aborted) Object.assign(job.state, { error: failureText(error), state: 'failed' })
    }
    job.endedAt = Date.now()
  }

  function known(id) {
    const job = jobs.get(id)
    if (!job) throw new PlannerError(404, 'Diese Anfrage gibt es nicht mehr.')
    return job
  }

  return {
    /** Starts `work` and gives the id of its job. `work` gets a signal that aborts when the job is stopped. */
    start(work) {
      assertFree()
      const id = randomUUID()
      const state = { id, state: 'running', progress: null, result: null, error: null }
      const job = { state, stop: new AbortController(), endedAt: null, seenAt: Date.now() }
      jobs.set(id, job)
      void run(job, work)
      return id
    },

    state(id) {
      const job = known(id)
      job.seenAt = Date.now()
      return job.state
    },

    /** Stops the work of a job and forgets the job. */
    stop(id) {
      known(id)
      forget(id)
    },
  }
}
