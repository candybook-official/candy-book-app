import { useState } from 'react'
import { Linking, Pressable, RefreshControl, ScrollView, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import Clipboard from '@react-native-clipboard/clipboard'
import { useQuery } from '@tanstack/react-query'
import * as Haptics from 'expo-haptics'
import { api } from '@/lib/api'
import { useSession, WalletCancelled } from '@/lib/session'
import { amount, img, short, usd } from '@/lib/format'
import type { Nft } from '@/lib/types'
import { Button, Card, ErrorBox, Loading, Muted, T } from '@/components/ui'
import { Mark } from '@/components/brand'
import { C } from '@/constants/theme'
import { AppConfig } from '@/constants/app-config'
import { formatError } from '@/utils/format-error'

// Wallet: sign in with the phone's wallet, then its SOL and $CANDYBOOK balances and the NFTs it holds.

type Balances = { sol: number; solUsd: number; token: number; tokenUsd: number }

function SignIn() {
  const { signIn } = useSession()
  const [error, setError] = useState('')
  return (
    <LinearGradient colors={['#FFE1EF', '#EDE6FF', '#D4F7EA']} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1, padding: 24, justifyContent: 'center', gap: 22 }}>
        <View style={{ alignItems: 'center', gap: 16 }}>
          <Mark width={170} />
          <T w="bold" style={{ fontSize: 32, textAlign: 'center' }}>
            Your Candybook wallet
          </T>
          <T style={{ fontSize: 16, textAlign: 'center', color: C.muted }}>
            Sign in with your Solana wallet to mint, see your balances and the NFTs you hold.
          </T>
        </View>
        {error ? (
          <Card tint={C.pinkSoft}>
            <T w="semibold">{error}</T>
          </Card>
        ) : null}
        <Button
          title="Connect wallet"
          onPress={async () => {
            setError('')
            try {
              await signIn()
            } catch (e) {
              if (!(e instanceof WalletCancelled)) setError(formatError(e))
            }
          }}
        />
        <Muted style={{ textAlign: 'center' }}>
          Works with Seeker&apos;s Seed Vault, Phantom, Solflare and any Mobile Wallet Adapter wallet. Signing in is
          free and sends nothing onchain.
        </Muted>
      </SafeAreaView>
    </LinearGradient>
  )
}

export default function WalletTab() {
  const { ready, user, signOut } = useSession()
  const [copied, setCopied] = useState(false)
  const bal = useQuery({
    queryKey: ['balances', user?.wallet],
    enabled: Boolean(user),
    queryFn: () => api<Balances>(`/api/balances?wallet=${user!.wallet}`, { auth: false }),
  })
  const nfts = useQuery({
    queryKey: ['my-nfts', user?.wallet],
    enabled: Boolean(user),
    queryFn: () => api<{ nfts: Nft[] }>('/api/my-nfts'),
  })

  if (!ready) return <Loading />
  if (!user) return <SignIn />

  const copy = () => {
    Clipboard.setString(user.wallet)
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  const refreshing = bal.isRefetching || nfts.isRefetching

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top']}>
      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void Promise.all([bal.refetch(), nfts.refetch()])}
            tintColor={C.pinkDeep}
            colors={[C.pinkDeep]}
          />
        }
      >
        <T w="bold" style={{ fontSize: 30 }}>
          Wallet
        </T>
        <Card style={{ gap: 10 }}>
          <Muted>Signed in as</Muted>
          <Pressable
            onPress={copy}
            accessibilityRole="button"
            accessibilityLabel="Copy wallet address"
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}
          >
            <T w="semibold" style={{ fontSize: 17 }}>
              {short(user.wallet, 6)}
            </T>
            <T w="semibold" style={{ color: C.pinkDeep }}>
              {copied ? 'Copied ✓' : 'Copy'}
            </T>
          </Pressable>
        </Card>

        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Card style={{ flex: 1, gap: 4 }}>
            <Muted>SOL</Muted>
            <T w="bold" style={{ fontSize: 24 }} numberOfLines={1} adjustsFontSizeToFit>
              {bal.data ? amount(bal.data.sol) : '…'}
            </T>
            <Muted>{bal.data ? usd(bal.data.solUsd) : ' '}</Muted>
          </Card>
          <Card style={{ flex: 1, gap: 4 }}>
            <Muted>${AppConfig.tokenSymbol}</Muted>
            <T w="bold" style={{ fontSize: 24 }} numberOfLines={1} adjustsFontSizeToFit>
              {bal.data ? amount(bal.data.token, 2) : '…'}
            </T>
            <Muted>{bal.data ? usd(bal.data.tokenUsd) : ' '}</Muted>
          </Card>
        </View>
        {bal.error ? <ErrorBox message={(bal.error as Error).message} onRetry={() => bal.refetch()} /> : null}

        <Card style={{ gap: 12 }}>
          <T w="bold" style={{ fontSize: 20 }}>
            Your NFTs{nfts.data?.nfts.length ? ` (${nfts.data.nfts.length})` : ''}
          </T>
          {nfts.isLoading ? (
            <Loading />
          ) : nfts.error ? (
            <ErrorBox message={(nfts.error as Error).message} onRetry={() => nfts.refetch()} />
          ) : !nfts.data?.nfts.length ? (
            <Muted>No NFTs from verified collections in this wallet yet.</Muted>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {nfts.data.nfts.map((n) => (
                <Pressable
                  key={n.id}
                  onPress={() => Linking.openURL(`${AppConfig.uri}/nft/${n.id}`)}
                  style={{ width: '31.5%', gap: 4 }}
                  accessibilityRole="button"
                  accessibilityLabel={n.name}
                >
                  <Image
                    source={img(n.image) ? { uri: img(n.image) } : undefined}
                    style={{
                      width: '100%',
                      aspectRatio: 1,
                      borderRadius: 12,
                      borderWidth: 2,
                      borderColor: C.ink,
                      backgroundColor: C.pinkSoft,
                    }}
                    contentFit="cover"
                  />
                  <Muted numberOfLines={1} style={{ fontSize: 11 }}>
                    {n.name}
                  </Muted>
                </Pressable>
              ))}
            </View>
          )}
        </Card>

        <Button kind="ghost" small title="Sign out" onPress={signOut} />
      </ScrollView>
    </SafeAreaView>
  )
}
