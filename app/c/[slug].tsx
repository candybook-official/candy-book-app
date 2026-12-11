import { useState } from 'react'
import { RefreshControl, ScrollView, View } from 'react-native'
import { Image } from 'expo-image'
import { Stack, useLocalSearchParams } from 'expo-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { img, usd } from '@/lib/format'
import { openWeb } from '@/lib/links'
import type { Collection } from '@/lib/types'
import { Card, ErrorBox, Loading, Muted, Pill as Tag, T } from '@/components/ui'
import { PHASE, Progress, coverOf } from '@/features/collections'
import { MintPanel } from '@/features/mint'
import {
  AlertPill,
  Description,
  Links,
  RemindPill,
  ReportPill,
  STANDARD_LABEL,
  Updates,
  WatchPill,
  creatorLabel,
  openCreator,
  type Link,
} from '@/features/collection/header'
import { Pill } from '@/features/collection/shared'
import { CollectionGallery, PickGrid, type Item } from '@/features/collection/gallery'
import { PoolMarket, PoolStats, type PoolInfo } from '@/features/collection/pool'
import { HolderListings, MarketSection } from '@/features/collection/market'
import { Analytics, RecentMints, ShareBox, YourNfts, type AnalyticsData } from '@/features/collection/more'
import { C } from '@/constants/theme'

// One collection, with everything the website's collection page has: header (links, creator, on-chain, watch,
// remind me, price alert, report), mint (random, or pick your NFT), the pool, holders' listings, the whole
// collection with search / filter / sort / pages, your NFTs, the marketplace (buy floor, collection offers,
// chart, auctions, recent sales), share and earn, creator updates, recently minted and analytics.

type Full = Collection & {
  links: Link[]
  creator: string
  creatorProfile: { handle: string } | null
  escrow: boolean
  standard: string
  referralPct: number
  claimed: boolean
}
type Data = {
  collection: Full
  preview: { image: string | null; name: string }[]
  pool: (PoolInfo & { buyUsd: number; startUsd: number; stepPct: number }) | null
  analytics: AnalyticsData | null
}

const solscan = (a: string) => `https://solscan.io/account/${a}`

export default function CollectionScreen() {
  const { slug, ref } = useLocalSearchParams<{ slug: string; ref?: string }>()
  const qc = useQueryClient()
  const [picked, setPicked] = useState<Item | null>(null)
  const q = useQuery({
    queryKey: ['collection', slug],
    refetchInterval: 15_000,
    queryFn: () => api<Data>(`/api/c/${encodeURIComponent(String(slug))}`, { auth: false }),
  })
  const c = q.data?.collection
  if (q.isLoading) return <Loading label="Opening the collection" />
  if (q.error || !c) {
    return (
      <View style={{ padding: 16 }}>
        <ErrorBox message={q.error ? (q.error as Error).message : 'Collection not found'} onRetry={() => q.refetch()} />
      </View>
    )
  }
  const pool = q.data?.pool ?? null
  const phase = c.external ? { label: 'Marketplace', tint: C.lilacSoft } : (PHASE[c.phase] ?? PHASE.setup)
  const banner = img(c.banner)
  const refCode = typeof ref === 'string' ? ref : null
  const refresh = () => {
    void q.refetch()
    qc.invalidateQueries({ queryKey: ['c-market', c.slug] })
    qc.invalidateQueries({ queryKey: ['pool-items', c.slug] })
    qc.invalidateQueries({ queryKey: ['my-nfts'] })
  }
  const pickMode = c.mintMode === 'pick' && c.status === 'LIVE' && c.minted < c.supply && !c.hidden

  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={q.isRefetching}
          onRefresh={() => {
            refresh()
            qc.invalidateQueries({ queryKey: ['items', c.slug] })
            qc.invalidateQueries({ queryKey: ['auctions'] })
          }}
          tintColor={C.pinkDeep}
          colors={[C.pinkDeep]}
        />
      }
    >
      <Stack.Screen options={{ title: c.name }} />

      <Card style={{ padding: 10, gap: 12 }}>
        <Image
          source={banner ? { uri: banner } : undefined}
          style={{ width: '100%', aspectRatio: 3, borderRadius: 16, backgroundColor: C.lilacSoft }}
          contentFit="cover"
        />
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingHorizontal: 4 }}>
          <Image
            source={coverOf(c) ? { uri: coverOf(c)! } : undefined}
            style={{
              width: 72,
              height: 72,
              borderRadius: 18,
              borderWidth: 2.5,
              borderColor: C.ink,
              backgroundColor: C.pinkSoft,
            }}
          />
          <View style={{ flex: 1, gap: 6 }}>
            <T w="bold" style={{ fontSize: 22 }} numberOfLines={2}>
              {c.name} {c.verified ? <T style={{ color: '#4C8DFF', fontSize: 18 }}>✔︎</T> : null}
            </T>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              <Tag tint={phase.tint}>{phase.label}</Tag>
              {c.hidden ? <Tag tint={C.yellow}>Hidden until reveal</Tag> : null}
            </View>
          </View>
        </View>
        <View style={{ paddingHorizontal: 4, gap: 12, paddingBottom: 4 }}>
          {c.description ? <Description text={c.description} /> : null}
          <Links website={c.website} x={c.x} links={c.links} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {c.external ? (
              <Pill label="Third-party collection" onPress={() => undefined} />
            ) : (
              <Pill label={creatorLabel(c.creator, c.creatorProfile)} onPress={() => openCreator(c.creator)} />
            )}
            {c.collectionAddress ? (
              <Pill label="On-chain ↗" onPress={() => void openWeb(solscan(c.collectionAddress!))} />
            ) : null}
            {c.escrow ? <Pill tint={C.mintSoft} label="🛡️ Protected" onPress={() => undefined} /> : null}
            {!c.external ? <Pill label={`${c.royaltyPct}% royalty`} onPress={() => undefined} /> : null}
            <Pill
              label={STANDARD_LABEL[c.standard] ?? (c.external ? 'NFT' : 'Metaplex Core')}
              onPress={() => undefined}
            />
            <WatchPill collectionId={c.id} />
            {!c.external && c.phase === 'upcoming' && c.status === 'LIVE' ? <RemindPill collectionId={c.id} /> : null}
            <AlertPill c={c} />
            <ReportPill c={c} />
            {c.external ? (
              c.claimed ? (
                <Pill label="Claimed by its team" onPress={() => undefined} />
              ) : (
                <Pill label="Your project? Claim it" onPress={() => void openWeb(`/projects/claim/${c.slug}`)} />
              )
            ) : null}
          </View>
          {!c.external ? (
            <>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Muted>{c.pricing === 'curve' ? 'Price now' : 'Price'}</Muted>
                <T w="bold">{pool ? usd(pool.buyUsd) : c.priceUsd ? usd(c.priceUsd) : 'Free'}</T>
              </View>
              <Progress c={c} />
            </>
          ) : null}
        </View>
      </Card>

      {c.suspended ? (
        <Card tint={C.pinkSoft}>
          <T w="semibold">
            Suspended by Candybook. {c.external ? 'Trading is' : 'Minting and trading are'} paused
            {c.suspendedReason ? `: ${c.suspendedReason.replace(/[.!?]*$/, '')}.` : '.'} You can still cancel your
            listings and offers.
          </T>
        </Card>
      ) : null}
      {c.external ? (
        <Muted>
          Not launched on Candybook: check the collection address before you buy. Royalties set on each NFT are paid to
          its creators on every sale.
        </Muted>
      ) : null}

      {!c.external && c.status === 'LIVE' ? (
        <MintPanel
          c={c}
          pool={pool}
          picked={picked}
          onUnpick={() => setPicked(null)}
          refCode={refCode}
          onMinted={() => (setPicked(null), refresh())}
        />
      ) : null}
      {pool ? <PoolStats pool={pool} /> : null}
      {pool ? <PoolMarket c={c} onTraded={refresh} /> : null}
      <HolderListings c={c} onTraded={refresh} />

      {!c.external ? (
        c.hidden ? (
          <Card style={{ gap: 8 }}>
            {c.hiddenImage ? (
              <Image
                source={{ uri: img(c.hiddenImage)! }}
                style={{ width: 120, height: 120, borderRadius: 14, borderWidth: 2, borderColor: C.ink }}
              />
            ) : null}
            <Muted>The art is hidden until the creator reveals it.</Muted>
          </Card>
        ) : pickMode ? (
          <PickGrid c={c} picked={picked} onPick={setPicked} refCode={refCode} onMinted={refresh} />
        ) : (
          <CollectionGallery c={c} />
        )
      ) : null}

      <YourNfts c={c} pool={pool} onTraded={refresh} />
      <MarketSection c={c} refCode={refCode} onTraded={refresh} />
      {!c.external ? <ShareBox c={c} /> : null}
      <Updates slug={c.slug} />
      {!c.external ? <RecentMints c={c} /> : null}
      {!c.external && q.data?.analytics ? <Analytics a={q.data.analytics} referrals={c.referralPct > 0} /> : null}
    </ScrollView>
  )
}
