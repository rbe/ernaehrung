import type { JobState } from '../../shared/types'
import { call, part } from './request'

const POLL_MS = 1000

/** Waits, but not after an abort. */
function pause(signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, POLL_MS)
    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      resolve()
    })
  })
}

/** The state of the job. When the server does not give it, nobody waits any more, so the job ends too. */
async function stateOf(job: string, signal: AbortSignal): Promise<JobState> {
  try {
    return await call<JobState>('GET', job)
  } catch (error) {
    if (!signal.aborted) stopJob(job)
    throw error
  }
}

async function resultOf(job: string, signal: AbortSignal): Promise<JobState['result']> {
  for (;;) {
    signal.throwIfAborted()
    const { state, result, error } = await stateOf(job, signal)
    if (state === 'done') return result
    if (state === 'failed') throw new Error(error ?? 'Das hat nicht geklappt.')
    await pause(signal)
  }
}

/** Stops the question on the server. keepalive lets the request go out while the browser leaves the page. */
function stopJob(job: string): void {
  fetch(job, { method: 'DELETE', keepalive: true }).catch(() => {
    // Nobody waits for the answer any more. The server stops a job that no page asks for.
  })
}

/**
 * Asks the AI and waits for the answer. The question is a job of the server, because a slow local model needs
 * longer than one request may take. An abort, a failure, and leaving the page stop the question there.
 */
export async function askAi(base: string, route: string, body: unknown, signal: AbortSignal) {
  const { id } = await call<{ id: string }>('POST', `${base}${route}`, body)
  const job = `${base}/jobs/${part(id)}`
  const stop = () => stopJob(job)
  signal.addEventListener('abort', stop)
  window.addEventListener('pagehide', stop)
  try {
    if (signal.aborted) stop()
    return await resultOf(job, signal)
  } finally {
    signal.removeEventListener('abort', stop)
    window.removeEventListener('pagehide', stop)
  }
}
