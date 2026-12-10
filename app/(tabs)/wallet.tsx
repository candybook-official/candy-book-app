import { useState } from 'react'
import { Pressable, RefreshControl, View } from 'react-native'
import { router } from 'expo-router'
import Clipboard from '@react-native-clipboard/clipboard'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import * as Haptics from 'expo-haptics'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'
import { amount, short, usd } from '@/lib/format'
import type { Nft } from '@/lib/types'
import { Button, Card, ErrorBox, Loading, Muted, T } from '@/components/ui'
import { Grid, NftTile, Screen, Segmented } from '@/components/kit'
import { Mark } from '@/components/brand'
import { WalletActions } from '@/features/wallet-actions'
import { MyMarket } from '@/features/my-market'
import { Watchlist } from '@/features/watchlist'
import { C } from '@/constants/theme'
import { AppConfig } from '@/constants/app-config'
import { TopBar } from '@/components/top-bar'

// Wallet: balances, buy / sell / send, your NFTs and watchlist, and your marketplace activity.

type Balances = { sol: number; solUsd: number; token: number; tokenUsd: number }

export default function WalletTab() {
  const { ready, user, signer } = useSession()
  const qc = useQueryClient()
  const [copied, setCopied] = useState(false)
  const [view, setView] = useState<'nfts' | 'watchlist'>('nfts')
  const bal = useQuery({
    queryKey: ['balances', user?.wallet],
    enabled: Boolean(user?.wallet),
    queryFn: () => api<Balances>(`/api/balances?wallet=${user!.wallet}`, { auth: false }),
  })
  const nfts = useQuery({
    queryKey: ['my-nfts', user?.wallet],
    enabled: Boolean(user?.wallet),
    queryFn: () => api<{ nfts: Nft[] }>('/api/my-nfts'),
  })

  if (!ready) return <Loading />
  if (!user?.wallet) {
    return (
      <Screen top>
        <View style={{ alignItems: 'center', gap: 14, marginTop: 40 }}>
          <Mark width={150} />
          <T w="bold" style={{ fontSize: 30, textAlign: 'center' }}>
            Your Candybook wallet
          </T>
          <Muted style={{ fontSize: 15, textAlign: 'center' }}>
            Sign in to see your balances and NFTs, buy and sell, and keep a watchlist.
          </Muted>
        </View>
        <Button
          title={user ? 'Setting up your wallet…' : 'Sign in'}
          disabled={Boolean(user)}
          onPress={() => router.push('/sign-in')}
        />
      </Screen>
    )
  }
  const wallet = user.wallet
  const copy = () => {
    Clipboard.setString(wallet)
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  const refreshAll = () => void qc.invalidateQueries()

  return (
    <Screen
      top
      refresh={
        <RefreshControl
          refreshing={bal.isRefetching || nfts.isRefetching}
          onRefresh={refreshAll}
          tintColor={C.pinkDeep}
          colors={[C.pinkDeep]}
        />
      }
    >
      <TopBar title="Wallet" />
      <Card style={{ gap: 8 }}>
        <Muted>
          {signer === 'embedded' ? 'Your Candybook wallet' : 'Signed in with your wallet app'}
          {user.x ? ` · @${user.x}` : ''}
        </Muted>
        <Pressable
          onPress={copy}
          accessibilityRole="button"
          accessibilityLabel="Copy wallet address"
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}
        >
          <T w="semibold" style={{ fontSize: 17 }}>
            {short(wallet, 6)}
          </T>
          <T w="semibold" style={{ color: C.pinkDeep }}>
            {copied ? 'Copied ✓' : 'Copy'}
          </T>
        </Pressable>
      </Card>

      <View style={{ flexDirection: 'row', gap: 12 }}>
        {[
          ['SOL', bal.data?.sol, bal.data?.solUsd, 4],
          [`$${AppConfig.tokenSymbol}`, bal.data?.token, bal.data?.tokenUsd, 2],
        ].map(([label, n, u, dp]) => (
          <Card key={String(label)} style={{ flex: 1, gap: 4 }}>
            <Muted>{label as string}</Muted>
            <T w="bold" style={{ fontSize: 24 }} numberOfLines={1} adjustsFontSizeToFit>
              {bal.data ? amount(n as number, dp as number) : '…'}
            </T>
            <Muted>{bal.data ? usd(u as number) : ' '}</Muted>
          </Card>
        ))}
      </View>
      {bal.error ? <ErrorBox message={(bal.error as Error).message} onRetry={() => bal.refetch()} /> : null}
      <WalletActions onChanged={refreshAll} />

      <Card style={{ gap: 12 }}>
        <Segmented
          options={[
            ['nfts', `Your NFTs${nfts.data?.nfts.length ? ` (${nfts.data.nfts.length})` : ''}`],
            ['watchlist', '☆ Watchlist'],
          ]}
          value={view}
          onChange={setView}
        />
        {view === 'watchlist' ? (
          <Watchlist />
        ) : nfts.isLoading ? (
          <Loading />
        ) : nfts.error ? (
          <ErrorBox message={(nfts.error as Error).message} onRetry={() => nfts.refetch()} />
        ) : !nfts.data?.nfts.length ? (
          <Muted>No NFTs from verified collections in this wallet yet.</Muted>
        ) : (
          <Grid>
            {nfts.data.nfts.map((n) => (
              <NftTile key={n.id} asset={n.id} name={n.name} image={n.image} />
            ))}
          </Grid>
        )}
      </Card>

      <MyMarket />

      <Button kind="ghost" small title="⚙️ Account · export wallet · sign out" onPress={() => router.push('/account')} />
    </Screen>
  )
}
