import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { VersionedTransaction } from '@solana/web3.js'
import { fromUint8Array, toUint8Array, useMobileWallet } from '@wallet-ui/react-native-web3js'
import { api, getToken, setToken } from '@/lib/api'

/*
 * Sign-in: connect over Mobile Wallet Adapter (Seeker's Seed Vault, Phantom, Solflare…), sign a short
 * message from the Candybook server, and keep the session token it returns. Nothing is sent onchain.
 * Every transaction after that is built by the server and signed here, in the phone's wallet.
 */

export type User = { id: number; wallet: string; x: string | null }
type Session = {
  ready: boolean
  user: User | null
  signIn: () => Promise<User>
  signOut: () => Promise<void>
  /** Signs base64 transactions in one wallet prompt and returns them signed (base64), in the same order. */
  signMany: (txs: string[]) => Promise<string[]>
}

export class WalletCancelled extends Error {}

const SessionContext = createContext<Session>({} as Session)

/** MWA errors when the person backs out of the wallet, which isn't a failure. */
function cancelled(e: unknown) {
  const m = String((e as Error)?.message ?? e)
  return /cancel|declin|reject|denied|not authorized|user.*(abort|close)/i.test(m)
}

export function SessionProvider({ children }: PropsWithChildren) {
  const wallet = useMobileWallet()
  const [ready, setReady] = useState(false)
  const [user, setUser] = useState<User | null>(null)

  useEffect(() => {
    ;(async () => {
      if (!(await getToken())) return
      try {
        const me = await api<{ user: User }>('/api/mobile/me')
        setUser(me.user)
      } catch (e: any) {
        if (e?.status === 401) await setToken(null)
      }
    })().finally(() => setReady(true))
  }, [])

  const signIn = useCallback(async () => {
    try {
      const account = await wallet.connect()
      const address = account.publicKey.toBase58()
      const { message } = await api<{ message: string }>('/api/mobile/auth/challenge', {
        body: { wallet: address },
        auth: false,
      })
      const signed = await wallet.signMessage(new TextEncoder().encode(message))
      const out = await api<{ token: string; user: User }>('/api/mobile/auth/verify', {
        body: { wallet: address, message, signature: fromUint8Array(signed) },
        auth: false,
      })
      await setToken(out.token)
      setUser(out.user)
      return out.user
    } catch (e) {
      if (cancelled(e)) throw new WalletCancelled('You cancelled in your wallet.')
      throw e
    }
  }, [wallet])

  const signOut = useCallback(async () => {
    await setToken(null)
    setUser(null)
    await wallet.disconnect().catch(() => undefined)
  }, [wallet])

  const signMany = useCallback(
    async (txs: string[]) => {
      if (!user) throw new Error('Sign in first')
      const list = txs.map((t) => VersionedTransaction.deserialize(toUint8Array(t)))
      let signed: VersionedTransaction[]
      try {
        signed = await wallet.signTransactions(list)
      } catch (e) {
        if (cancelled(e)) throw new WalletCancelled('You cancelled in your wallet. Nothing was charged.')
        throw e
      }
      // The wallet app may be on another account than the one this session signed in with.
      const now = wallet.account?.publicKey.toBase58()
      if (now && now !== user.wallet) {
        throw new Error(
          'Your wallet app is on a different account than the one you signed in with. Switch back, or sign out and sign in again.',
        )
      }
      return signed.map((t) => fromUint8Array(t.serialize()))
    },
    [wallet, user],
  )

  const value = useMemo(() => ({ ready, user, signIn, signOut, signMany }), [ready, user, signIn, signOut, signMany])
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export const useSession = () => useContext(SessionContext)
