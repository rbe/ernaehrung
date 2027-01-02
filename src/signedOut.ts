/** The page hears this event when the server refuses a request, because the sign-in ended. */
export const SIGNED_OUT_EVENT = 'foodie-signed-out'

/** fetch, which also tells the page that the sign-in ended. */
export async function ask(url: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(url, init)
  if (response.status === 401) window.dispatchEvent(new Event(SIGNED_OUT_EVENT))
  return response
}
