import { AppConfig } from '@/constants/app-config'

export function usd(n: number | null | undefined) {
  if (n == null || !Number.isFinite(n)) return '—'
  if (n === 0) return '$0'
  if (Math.abs(n) < 0.01) return `$${n.toPrecision(2)}`
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function amount(n: number | null | undefined, max = 4) {
  if (n == null || !Number.isFinite(n)) return '—'
  if (n === 0) return '0'
  if (Math.abs(n) >= 1_000_000)
    return Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(n)
  if (Math.abs(n) < 0.0001) return n.toPrecision(2)
  return n.toLocaleString('en-US', { maximumFractionDigits: Math.abs(n) >= 100 ? 2 : max })
}

export function short(address = '', n = 4) {
  return address.length > n * 2 + 2 ? `${address.slice(0, n)}…${address.slice(-n)}` : address
}

/** Images from the server can be relative ("/icon.svg"): make them full URLs. */
export function img(url: string | null | undefined) {
  if (!url) return undefined
  return /^https?:\/\//.test(url) ? url : `${AppConfig.apiUrl}${url.startsWith('/') ? '' : '/'}${url}`
}
