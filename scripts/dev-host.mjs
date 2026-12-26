// The Host check of the dev server (vite.config.ts). The API middleware answers before the Host check of
// Vite, so without this a DNS name that rebinds to 127.0.0.1 reaches the data.

const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/i

/** Answers 403 and returns true when the Host of the request does not name this machine. */
export function refuseForeignHost(req, res) {
  if (LOCAL_HOST.test(req.headers.host ?? '')) return false
  res.statusCode = 403
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.end(JSON.stringify({ error: 'forbidden' }))
  return true
}
