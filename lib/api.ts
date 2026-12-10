import { AppConfig } from '@/constants/app-config'

// Calls to the Candybook server. Signed-in calls carry the Privy access token (the same sign-in the
// website uses), so the app and candybook.fun share one account.

let tokenGetter: (() => Promise<string | null>) | null = null

/** Set by the session once Privy is ready. */
export function setTokenGetter(fn: (() => Promise<string | null>) | null) {
  tokenGetter = fn
}

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export async function api<T = any>(
  path: string,
  opts: { method?: string; body?: unknown; auth?: boolean } = {},
): Promise<T> {
  const headers: Record<string, string> = { accept: 'application/json' }
  if (opts.body !== undefined) headers['content-type'] = 'application/json'
  const t = opts.auth === false || !tokenGetter ? null : await tokenGetter().catch(() => null)
  if (t) headers.authorization = `Bearer ${t}`
  let res: Response
  try {
    res = await fetch(`${AppConfig.apiUrl}${path}`, {
      method: opts.method ?? (opts.body !== undefined ? 'POST' : 'GET'),
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    })
  } catch {
    throw new ApiError("Can't reach Candybook. Check your connection.", 0)
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(data?.error || `Something went wrong (${res.status})`, res.status)
  return data as T
}

/** For queries: same as api, with `me=<wallet>` added so the server marks your own rows. */
export const withMe = (path: string, wallet?: string | null) =>
  wallet ? `${path}${path.includes('?') ? '&' : '?'}me=${wallet}` : path

/** The signed-in Authorization header, for uploads and downloads that don't go through api(). */
export async function authHeaders(): Promise<Record<string, string>> {
  const t = tokenGetter ? await tokenGetter().catch(() => null) : null
  return t ? { authorization: `Bearer ${t}` } : {}
}
