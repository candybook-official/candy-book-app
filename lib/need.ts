import { useCallback } from 'react'
import { router } from 'expo-router'
import { useSession } from '@/lib/session'

/** Runs `fn` when signed in (with a wallet); otherwise opens the sign-in screen first. */
export function useNeedSignIn() {
  const { user } = useSession()
  return useCallback(
    (fn: () => unknown) => {
      if (user?.wallet) fn()
      else router.push('/sign-in')
    },
    [user],
  )
}
