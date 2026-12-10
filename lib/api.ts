import * as SecureStore from 'expo-secure-store'
import { AppConfig } from '@/constants/app-config'

// Calls to the Candybook server. The session token (from signing in with the wallet) is kept in the
// phone's secure storage and sent as a bearer token.

const TOKEN_KEY = 'candybook.session'
let token: string | null = null
let loaded = false

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export async function getToken() {
  if (!loaded) {
    token = await SecureStore.getItemAsync(TOKEN_KEY).catch(() => null)
    loaded = true
  }
  return token
}

export async function setToken(t: string | null) {
  token = t
  loaded = true
  if (t) await SecureStore.setItemAsync(TOKEN_KEY, t)
  else await SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => undefined)
}

export async function api<T = any>(
  path: string,
  opts: { method?: string; body?: unknown; auth?: boolean } = {},
): Promise<T> {
  const headers: Record<string, string> = { accept: 'application/json' }
  if (opts.body !== undefined) headers['content-type'] = 'application/json'
  const t = opts.auth === false ? null : await getToken()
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
