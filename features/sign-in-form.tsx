import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { useSession, WalletCancelled } from '@/lib/session'
import type { OAuthProvider } from '@/lib/session'
import { Button, Card, Muted, T } from '@/components/ui'
import { Field } from '@/components/kit'
import { C } from '@/constants/theme'
import { AppConfig } from '@/constants/app-config'
import { formatError } from '@/utils/format-error'

// The sign-in choices: a Solana wallet app, Google, X, Discord or an email code (Privy, like the website).

const SOCIAL: [OAuthProvider, string, string][] = [
  ['google', 'Google', 'G'],
  ['twitter', 'X', '𝕏'],
  ['discord', 'Discord', '◉'],
]

export function SignInForm() {
  const { user, signInWithWallet, sendEmailCode, signInWithEmailCode, signInWithOAuth } = useSession()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  const run = async (fn: () => Promise<void>) => {
    setError('')
    try {
      await fn()
    } catch (e) {
      if (!(e instanceof WalletCancelled)) setError(formatError(e))
    }
  }

  if (!AppConfig.privyAppId) {
    return (
      <Card tint={C.pinkSoft}>
        <T w="semibold">Sign-in isn&apos;t set up in this build: EXPO_PUBLIC_PRIVY_APP_ID and EXPO_PUBLIC_PRIVY_CLIENT_ID are missing from .env.</T>
      </Card>
    )
  }

  return (
    <View style={{ gap: 14 }}>
      {user && !user.wallet ? (
        <Card tint={C.lilacSoft}>
          <T w="semibold">Setting up your wallet…</T>
        </Card>
      ) : null}
      <Button title="Connect a Solana wallet" onPress={() => run(signInWithWallet)} />
      <Muted style={{ textAlign: 'center', marginTop: -6 }}>Phantom, Solflare, Seeker&apos;s Seed Vault or any wallet app on this phone.</Muted>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1, height: 2, backgroundColor: C.border }} />
        <Muted>or</Muted>
        <View style={{ flex: 1, height: 2, backgroundColor: C.border }} />
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {SOCIAL.map(([p, label, glyph]) => (
          <Pressable
            key={p}
            accessibilityRole="button"
            accessibilityLabel={`Sign in with ${label}`}
            onPress={() => run(() => signInWithOAuth(p))}
            style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 4, paddingVertical: 12, borderRadius: 18, borderWidth: 2.5, borderBottomWidth: pressed ? 2.5 : 4.5, borderColor: C.ink, backgroundColor: C.surface })}
          >
            <T w="bold" style={{ fontSize: 20 }}>
              {glyph}
            </T>
            <T w="semibold" style={{ fontSize: 13 }}>
              {label}
            </T>
          </Pressable>
        ))}
      </View>
      <Card style={{ gap: 12 }}>
        {!sent ? (
          <>
            <Field label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
            <Button kind="lilac" title="Send me a code" disabled={!/.+@.+\..+/.test(email)} onPress={() => run(async () => (await sendEmailCode(email), setSent(true)))} />
          </>
        ) : (
          <>
            <Muted>We sent a code to {email}.</Muted>
            <Field label="Code" value={code} onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))} placeholder="000000" keyboardType="number-pad" autoComplete="one-time-code" />
            <Button kind="lilac" title="Sign in" disabled={code.length !== 6} onPress={() => run(() => signInWithEmailCode(email, code))} />
            <Button kind="ghost" small title="Use another email" onPress={() => (setSent(false), setCode(''))} />
          </>
        )}
      </Card>
      {error ? (
        <Card tint={C.pinkSoft}>
          <T w="semibold">{error}</T>
        </Card>
      ) : null}
    </View>
  )
}
