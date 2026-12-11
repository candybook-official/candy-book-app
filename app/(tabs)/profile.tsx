import { useState } from 'react'
import { Pressable, RefreshControl, View } from 'react-native'
import { router } from 'expo-router'
import Clipboard from '@react-native-clipboard/clipboard'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import * as Haptics from 'expo-haptics'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'
import { amount, short, usd } from '@/lib/format'
import { openWeb } from '@/lib/links'
import type { Nft } from '@/lib/types'
import { Button, Card, ErrorBox, Loading, Muted, SectionTitle, T } from '@/components/ui'
import { Grid, LinkRow, NftTile, Screen, Segmented } from '@/components/kit'
import { Mark } from '@/components/brand'
import { TopBar } from '@/components/top-bar'
import { WalletActions } from '@/features/wallet-actions'
import { MyMarket } from '@/features/my-market'
import { Watchlist } from '@/features/watchlist'
import { FeeCard, PortfolioCard } from '@/features/portfolio'
import { ProfileVerify } from '@/features/profile-verify'
import { EmailSettings } from '@/features/email-settings'
import { C } from '@/constants/theme'
import { AppConfig } from '@/constants/app-config'

// Profile: everything on the website's wallet page (balances, buy / sell / send, fee, portfolio, X verification,
// NFTs + watchlist, your marketplace activity, export key), plus emails, links and sign out.

type Balances = { sol: number; solUsd: number; token: number; tokenUsd: number }

/** Big balances in short form so they fit their card (48,706,404 → 48.71M). */
const compact = (n: number | undefined, dp: number) =>
  Math.abs(n ?? 0) < 100_000
    ? amount(n ?? 0, dp)
    : (n ?? 0).toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 2 })

export default function ProfileTab() {
  const { ready, user, signer, signOut } = useSession()
  const qc = useQueryClient()
  const [copied, setCopied] = useState(false)
  const [view, setView] = useState<'nfts' | 'watchlist'>('nfts')
  const [confirmOut, setConfirmOut] = useState(false)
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
        <TopBar title="Profile" />
        <View style={{ alignItems: 'center', gap: 14, marginTop: 20 }}>
          <Mark width={140} />
          <T w="bold" style={{ fontSize: 26, textAlign: 'center' }}>
            Your Candybook profile
          </T>
          <Muted style={{ fontSize: 15, textAlign: 'center' }}>
            Sign in to see your wallet, NFTs and watchlist, buy and sell, and launch collections.
          </Muted>
        </View>
        <Button
          title={user ? 'Setting up your wallet…' : 'Sign in'}
          disabled={Boolean(user)}
          onPress={() => router.push('/sign-in')}
        />
        <HelpLinks />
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
      <TopBar title="Profile" />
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
        {(
          [
            ['SOL', bal.data?.sol, bal.data?.solUsd, 4],
            [`$${AppConfig.tokenSymbol}`, bal.data?.token, bal.data?.tokenUsd, 2],
          ] as const
        ).map(([label, n, u, dp]) => (
          <Card key={label} style={{ flex: 1, gap: 4 }}>
            <Muted>{label}</Muted>
            <T w="bold" style={{ fontSize: 24 }} numberOfLines={1} adjustsFontSizeToFit>
              {bal.data ? compact(n, dp) : '…'}
            </T>
            <Muted>{bal.data ? usd(u) : ' '}</Muted>
          </Card>
        ))}
      </View>
      {bal.error ? <ErrorBox message={(bal.error as Error).message} onRetry={() => bal.refetch()} /> : null}
      <WalletActions onChanged={refreshAll} />
      <FeeCard />
      <PortfolioCard />
      <ProfileVerify />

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

      {signer === 'embedded' ? (
        <Card style={{ gap: 8 }}>
          <SectionTitle>Your private key</SectionTitle>
          <Muted>
            Export it to use this wallet in Phantom, Solflare or Backpack. Anyone with this key controls your wallet and
            everything in it, so never share it. This opens candybook.fun securely inside the app: sign in the same way,
            then tap Export private key.
          </Muted>
          <Button kind="ghost" title="Export private key" onPress={() => void openWeb('/wallet')} />
        </Card>
      ) : null}

      <EmailSettings />
      <HelpLinks />

      <Card style={{ gap: 10 }}>
        {confirmOut ? (
          <>
            <T w="semibold">Sign out of Candybook on this phone? Your NFTs and tokens stay in your wallet.</T>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button style={{ flex: 1 }} kind="ghost" small title="Stay" onPress={() => setConfirmOut(false)} />
              <Button style={{ flex: 1 }} small title="Sign out" onPress={signOut} />
            </View>
          </>
        ) : (
          <Button kind="ghost" title="Sign out" onPress={() => setConfirmOut(true)} />
        )}
      </Card>
    </Screen>
  )
}

function HelpLinks() {
  const { user } = useSession()
  return (
    <Card>
      <SectionTitle>More</SectionTitle>
      {user?.wallet ? (
        <LinkRow
          icon="🙂"
          title="My public profile"
          onPress={() => router.push({ pathname: '/u/[wallet]', params: { wallet: user.wallet! } })}
        />
      ) : null}
      {user?.creator ? (
        <LinkRow
          icon="📊"
          title="Dashboard"
          sub="Your collections and creator tools"
          onPress={() => router.push('/dashboard')}
        />
      ) : null}
      <LinkRow
        icon="☆"
        title="Watchlist"
        sub="Collections you watch"
        onPress={() => router.push(user?.wallet ? '/watchlist' : '/sign-in')}
      />
      <LinkRow icon="⏰" title="Upcoming mints" onPress={() => router.push('/upcoming')} />
      <LinkRow icon="🏆" title="Leaderboard" onPress={() => router.push('/leaderboard')} />
      <LinkRow icon="🔥" title="Burn tracker" onPress={() => router.push('/burn')} />
      <LinkRow icon="📖" title="Docs" onPress={() => void openWeb('/docs')} />
      <LinkRow icon="📜" title="Terms" onPress={() => void openWeb('/terms')} />
      <LinkRow icon="🔒" title="Privacy" onPress={() => void openWeb('/privacy')} />
    </Card>
  )
}
