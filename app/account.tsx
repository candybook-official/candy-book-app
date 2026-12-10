import { useState } from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import Clipboard from '@react-native-clipboard/clipboard'
import { useSession } from '@/lib/session'
import { short } from '@/lib/format'
import { openWeb } from '@/lib/links'
import { Button, Card, Muted, SectionTitle, T } from '@/components/ui'
import { Screen } from '@/components/kit'
import { EmailSettings } from '@/features/email-settings'
import { C } from '@/constants/theme'

// Your account: wallet, profile, export your wallet's key, email notifications and sign out.

export default function Account() {
  const { user, signer, signOut } = useSession()
  const [copied, setCopied] = useState(false)
  const [confirm, setConfirm] = useState(false)
  if (!user?.wallet) {
    return (
      <Screen>
        <Card style={{ gap: 12 }}>
          <Muted>Sign in to see your account.</Muted>
          <Button title="Sign in" onPress={() => router.push('/sign-in')} />
        </Card>
      </Screen>
    )
  }
  const wallet = user.wallet
  return (
    <Screen>
      <Card style={{ gap: 8 }}>
        <Muted>{signer === 'embedded' ? 'Your Candybook wallet' : 'Signed in with your wallet app'}</Muted>
        <T w="bold" style={{ fontSize: 18 }}>
          {short(wallet, 8)}
        </T>
        {user.x ? <Muted>X: @{user.x}</Muted> : null}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button
            style={{ flex: 1 }}
            kind="ghost"
            small
            title={copied ? 'Copied ✓' : 'Copy address'}
            onPress={() => {
              Clipboard.setString(wallet)
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            }}
          />
          <Button style={{ flex: 1 }} kind="ghost" small title="My profile" onPress={() => router.push({ pathname: '/u/[wallet]', params: { wallet } })} />
        </View>
      </Card>

      {signer === 'embedded' ? (
        <Card style={{ gap: 8 }}>
          <SectionTitle>Export wallet</SectionTitle>
          <Muted>
            Get your wallet&apos;s private key to use it in Phantom, Solflare or any Solana wallet. This opens candybook.fun securely inside the app: sign in the same way you did here, then tap Export on the wallet page. Never share the key with anyone.
          </Muted>
          <Button kind="lilac" title="Export wallet" onPress={() => void openWeb('/wallet')} />
        </Card>
      ) : (
        <Card style={{ gap: 6 }}>
          <SectionTitle>Your wallet</SectionTitle>
          <Muted>You signed in with a wallet app, so your keys stay in that app. Candybook never has them.</Muted>
        </Card>
      )}

      <EmailSettings />

      <Card style={{ gap: 10 }}>
        <SectionTitle>Sign out</SectionTitle>
        {confirm ? (
          <>
            <T w="semibold">Sign out of Candybook on this phone?</T>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button style={{ flex: 1 }} kind="ghost" small title="Stay" onPress={() => setConfirm(false)} />
              <Button style={{ flex: 1 }} small title="Sign out" onPress={signOut} />
            </View>
          </>
        ) : (
          <Button kind="ghost" title="Sign out" onPress={() => setConfirm(true)} />
        )}
        <Muted style={{ color: C.muted }}>Your NFTs and tokens stay in your wallet. Sign in again any time.</Muted>
      </Card>
    </Screen>
  )
}
