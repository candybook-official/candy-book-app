import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { VersionedTransaction } from '@solana/web3.js'
import {
  MobileWalletProviderContext,
  fromUint8Array,
  toUint8Array,
  useAuthorization,
  useMobileWallet,
} from '@wallet-ui/react-native-web3js'
import {
  useEmbeddedSolanaWallet,
  useLoginWithEmail,
  useLoginWithOAuth,
  useLoginWithSiws,
  usePrivy,
} from '@privy-io/expo'
import { api, setTokenGetter } from '@/lib/api'
import { AppConfig } from '@/constants/app-config'

/*
 * Sign-in is Privy, the same as candybook.fun, so the app and the website share one account:
 *   - email (a code), Google, X or Discord: Privy keeps an embedded Solana wallet for the account
 *   - Phantom, Solflare, Seeker's Seed Vault or any Mobile Wallet Adapter wallet: Sign-In With Solana
 * Every transaction is built by the Candybook server and signed here: in the embedded wallet, or in the
 * wallet app over Mobile Wallet Adapter. Nothing is signed on anyone's behalf.
 */

export type User = { id: number; wallet: string | null; x: string | null; admin: boolean; creator: boolean }
export type OAuthProvider = 'google' | 'twitter' | 'discord'

type Session = {
  ready: boolean
  user: User | null
  /** How this session signs: the account's embedded wallet, or a wallet app over Mobile Wallet Adapter. */
  signer: 'embedded' | 'mwa' | null
  signInWithWallet: () => Promise<void>
  sendEmailCode: (email: string) => Promise<void>
  signInWithEmailCode: (email: string, code: string) => Promise<void>
  signInWithOAuth: (provider: OAuthProvider) => Promise<void>
  signOut: () => Promise<void>
  refresh: () => Promise<void>
  /** Signs base64 transactions (one wallet prompt for a wallet app) and returns them signed, in order. */
  signMany: (txs: string[]) => Promise<string[]>
}

export class WalletCancelled extends Error {}

const SessionContext = createContext<Session>({} as Session)

/** Wallet errors when the person backs out, which isn't a failure. */
function cancelled(e: unknown) {
  const m = String((e as Error)?.message ?? e)
  return /cancel|declin|reject|denied|not authorized|user.*(abort|close)|dismiss/i.test(m)
}

type Me = {
  user: { id: number; wallet_address: string | null; x_username: string | null }
  isAdmin: boolean
  creator: boolean
}

export function SessionProvider({ children }: PropsWithChildren) {
  const privy = usePrivy()
  const embedded = useEmbeddedSolanaWallet()
  const mwa = useMobileWallet()
  // The same saved wallet authorization the hook above uses, for doing several steps in one wallet visit.
  const mwaAuth = useAuthorization(useContext(MobileWalletProviderContext))
  const { sendCode, loginWithCode } = useLoginWithEmail()
  const { login: oauthLogin } = useLoginWithOAuth()
  const siws = useLoginWithSiws()
  const [user, setUser] = useState<User | null>(null)
  const [loaded, setLoaded] = useState(false)
  const creating = useRef(false)

  // Every API call carries the Privy access token.
  useEffect(() => {
    setTokenGetter(privy.user ? () => privy.getAccessToken() : null)
  }, [privy.user, privy.getAccessToken])

  const embeddedAddress =
    embedded.status === 'connected' ? ((embedded as any).wallets?.[0]?.address ?? (embedded as any).publicKey) : null

  /** Saves the account on the server (as the website does) and reads its wallet. */
  const refresh = useCallback(async () => {
    if (!privy.user) {
      setUser(null)
      setLoaded(true)
      return
    }
    try {
      const me = await api<Me>('/api/me', { method: 'POST' })
      setUser({
        id: Number(me.user.id),
        wallet: me.user.wallet_address,
        x: me.user.x_username,
        admin: Boolean(me.isAdmin),
        creator: Boolean(me.creator),
      })
    } catch {
      setUser(null)
    } finally {
      setLoaded(true)
    }
  }, [privy.user])

  useEffect(() => {
    if (privy.isReady) void Promise.resolve().then(refresh)
  }, [privy.isReady, refresh])

  // Email and social sign-ins get an embedded Solana wallet (like the website); then the server picks it up.
  useEffect(() => {
    if (!privy.user || !user || user.wallet || creating.current) return
    if (embedded.status === 'not-created' && embedded.create) {
      creating.current = true
      embedded
        .create()
        .catch(() => undefined)
        .finally(() => {
          creating.current = false
          setTimeout(refresh, 800)
        })
    } else if (embedded.status === 'connected') {
      setTimeout(refresh, 800)
    }
  }, [privy.user, user, embedded, refresh])

  // One visit to the wallet app: connect, then (still in the wallet) sign the sign-in message, then back.
  const signInWithWallet = useCallback(async () => {
    try {
      let signed: { message: string; signature: Uint8Array } | null = null
      await mwa.connectAnd(async (wallet: any) => {
        const account = await mwaAuth.authorizeSession(wallet)
        const address = account.publicKey.toBase58()
        const { message } = await siws.generateMessage({
          wallet: { address },
          from: { domain: new URL(AppConfig.uri).host, uri: `${AppConfig.scheme}://` },
          chain: AppConfig.chain as any,
        })
        const [signature] = await wallet.signMessages({
          addresses: [account.addressBase64],
          payloads: [new TextEncoder().encode(message)],
        })
        signed = { message, signature }
      })
      if (!signed) throw new WalletCancelled('You cancelled in your wallet.')
      const { message, signature } = signed as { message: string; signature: Uint8Array }
      await siws.login({
        message,
        signature: fromUint8Array(signature),
        wallet: { walletClientType: 'mobile_wallet_adapter', connectorType: 'mobile_wallet_adapter' },
      })
    } catch (e) {
      if (e instanceof WalletCancelled) throw e
      if (cancelled(e)) throw new WalletCancelled('You cancelled in your wallet.')
      throw e
    }
  }, [mwa, mwaAuth, siws])

  const sendEmailCode = useCallback(
    async (email: string) => {
      await sendCode({ email: email.trim() })
    },
    [sendCode],
  )

  const signInWithEmailCode = useCallback(
    async (email: string, code: string) => {
      await loginWithCode({ email: email.trim(), code: code.trim() })
    },
    [loginWithCode],
  )

  const signInWithOAuth = useCallback(
    async (provider: OAuthProvider) => {
      try {
        await oauthLogin({ provider })
      } catch (e) {
        if (cancelled(e)) throw new WalletCancelled('Sign-in was cancelled.')
        throw e
      }
    },
    [oauthLogin],
  )

  const signOut = useCallback(async () => {
    await privy.logout().catch(() => undefined)
    await mwa.disconnect().catch(() => undefined)
    setUser(null)
  }, [privy, mwa])

  const signer: Session['signer'] = !user?.wallet
    ? null
    : embeddedAddress && embeddedAddress === user.wallet
      ? 'embedded'
      : 'mwa'

  const signMany = useCallback(
    async (txs: string[]) => {
      if (!user?.wallet) throw new Error('Sign in first')
      const list = txs.map((t) => VersionedTransaction.deserialize(toUint8Array(t)))
      if (signer === 'embedded' && embedded.status === 'connected') {
        const provider = await (embedded as any).wallets[0].getProvider()
        const out: string[] = []
        for (const tx of list) {
          const { signedTransaction } = await provider.request({
            method: 'signTransaction',
            params: { transaction: tx },
          })
          out.push(fromUint8Array((signedTransaction as VersionedTransaction).serialize()))
        }
        return out
      }
      let signed: VersionedTransaction[]
      try {
        signed = await mwa.signTransactions(list)
      } catch (e) {
        if (cancelled(e)) throw new WalletCancelled('You cancelled in your wallet. Nothing was charged.')
        throw e
      }
      // The wallet app may be on another account than the one this session signed in with.
      const now = mwa.account?.publicKey.toBase58()
      if (now && now !== user.wallet) {
        throw new Error(
          'Your wallet app is on a different account than the one you signed in with. Switch back, or sign out and sign in again.',
        )
      }
      return signed.map((t) => fromUint8Array(t.serialize()))
    },
    [user, signer, embedded, mwa],
  )

  const value = useMemo(
    () => ({
      ready: privy.isReady && loaded,
      user,
      signer,
      signInWithWallet,
      sendEmailCode,
      signInWithEmailCode,
      signInWithOAuth,
      signOut,
      refresh,
      signMany,
    }),
    [
      privy.isReady,
      loaded,
      user,
      signer,
      signInWithWallet,
      sendEmailCode,
      signInWithEmailCode,
      signInWithOAuth,
      signOut,
      refresh,
      signMany,
    ],
  )
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export const useSession = () => useContext(SessionContext)
