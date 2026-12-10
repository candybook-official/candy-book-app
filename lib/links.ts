import { router } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { AppConfig } from '@/constants/app-config'
import { C } from '@/constants/theme'

// Opens a candybook.fun link (from notifications, emails, shares) on the matching app screen.
// Pages the app doesn't have yet open in an in-app browser, never outside the app.

export function openInApp(url: string) {
  const path = url.replace(/^https?:\/\/(www\.)?candybook\.fun/i, '') || '/'
  const [p] = path.split(/[?#]/)
  const parts = p.split('/').filter(Boolean).map(decodeURIComponent)
  const [a, b] = parts
  if (!a) return router.push('/')
  if (a === 'c' && b) return router.push({ pathname: '/c/[slug]', params: { slug: b } })
  if (a === 'nft' && b) return router.push({ pathname: '/nft/[asset]', params: { asset: b } })
  if (a === 'raffles' && b === 'new') return router.push('/raffle/new')
  if (a === 'raffles' && b) return router.push({ pathname: '/raffle/[id]', params: { id: b } })
  if (a === 'raffles') return router.push('/raffles')
  if (a === 'u' && b) return router.push({ pathname: '/u/[wallet]', params: { wallet: b } })
  if (a === 'wallet' || a === 'watchlist') return router.push('/profile')
  if (a === 'market') return router.push('/market')
  if (a === 'upcoming') return router.push('/upcoming')
  if (a === 'leaderboard') return router.push('/leaderboard')
  if (a === 'burn') return router.push('/burn')
  if (a === 'collections') return router.push('/')
  if (a === 'create' && /[?&]id=/.test(path)) return router.push({ pathname: '/setup/[id]', params: { id: new URLSearchParams(path.split('?')[1]).get('id')! } })
  if (a === 'create') return router.push('/create')
  if (a === 'dashboard' && b) return router.push({ pathname: '/manage/[id]', params: { id: b } })
  if (a === 'dashboard') return router.push('/dashboard')
  return openWeb(path)
}

/** A candybook.fun page in the in-app browser. */
export function openWeb(path: string) {
  const url = /^https?:/.test(path) ? path : `${AppConfig.apiUrl}${path.startsWith('/') ? '' : '/'}${path}`
  return WebBrowser.openBrowserAsync(url, { toolbarColor: C.bg, controlsColor: C.pinkDeep, showTitle: true }).catch(() => undefined)
}
