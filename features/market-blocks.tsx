import { Pressable, ScrollView, View } from 'react-native'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { api, withMe } from '@/lib/api'
import { useSession } from '@/lib/session'
import { img, short, usd } from '@/lib/format'
import { Button, Card, Loading, Muted, T } from '@/components/ui'
import { Grid, NftTile } from '@/components/kit'
import { Countdown } from '@/features/auction'
import { OfferRow, type Offer } from '@/features/offers'
import { C } from '@/constants/theme'

// Marketplace blocks shared by the Market tab, collection pages and the wallet.

export type AuctionCard = {
  id: string
  asset: string
  name: string | null
  image: string | null
  startUsd: number
  topUsd: number | null
  bids: number
  endsAt: string
  status: string
  mine: boolean
  collectionName?: string
  leading?: boolean
}

export function AuctionCardView({ a, width = 170 }: { a: AuctionCard; width?: number }) {
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/nft/[asset]', params: { asset: a.asset } })}
      accessibilityRole="button"
      style={{ width, gap: 4 }}
    >
      <Image
        source={img(a.image) ? { uri: img(a.image) } : undefined}
        style={{
          width: '100%',
          aspectRatio: 1,
          borderRadius: 16,
          borderWidth: 2,
          borderColor: C.ink,
          backgroundColor: C.pinkSoft,
        }}
        contentFit="cover"
      />
      <T w="semibold" numberOfLines={1}>
        {a.name || short(a.asset)}
      </T>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <T w="bold">{usd(a.topUsd ?? a.startUsd)}</T>
        <Muted style={{ fontSize: 12 }}>{a.topUsd != null ? `${a.bids} bid${a.bids === 1 ? '' : 's'}` : 'start'}</Muted>
      </View>
      {a.status === 'ACTIVE' ? <Countdown at={a.endsAt} /> : <Muted>Finishing…</Muted>}
    </Pressable>
  )
}

/** Live auctions, ending soonest first (one collection's, or all). Hidden when there are none. */
export function AuctionStrip({
  collectionId = null,
  title = 'Live auctions',
}: {
  collectionId?: string | null
  title?: string
}) {
  const { user } = useSession()
  const q = useQuery({
    queryKey: ['auctions', collectionId, user?.wallet],
    queryFn: () =>
      api<{ total: number; rows: AuctionCard[] }>(
        withMe(`/api/auctions?limit=20${collectionId ? `&c=${collectionId}` : ''}`, user?.wallet),
        { auth: false },
      ),
  })
  if (!q.data?.total) return null
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T w="bold" style={{ fontSize: 20 }}>
          🔨 {title}
        </T>
        <Muted>{q.data.total.toLocaleString()} live</Muted>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
        {q.data.rows.map((a) => (
          <AuctionCardView key={a.id} a={a} />
        ))}
      </ScrollView>
    </Card>
  )
}

type FeedListing = {
  id: string
  asset: string
  name: string | null
  image: string | null
  usd: number
  mine: boolean
  collectionName: string
}

/** Newest listings across every collection. */
export function ListingsFeed() {
  const { user } = useSession()
  const q = useInfiniteQuery({
    queryKey: ['feed', 'listings', user?.wallet],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      api<{ rows: FeedListing[]; page: number; pages: number }>(
        withMe(`/api/market/feed?kind=listings&page=${pageParam}&limit=12`, user?.wallet),
        { auth: false },
      ),
    getNextPageParam: (l) => (l.page < l.pages ? l.page + 1 : undefined),
  })
  const rows = (q.data?.pages ?? []).flatMap((p) => p.rows)
  return (
    <Card style={{ gap: 12 }}>
      <T w="bold" style={{ fontSize: 20 }}>
        Newest listings
      </T>
      {q.isLoading ? (
        <Loading />
      ) : !rows.length ? (
        <Muted>Nothing listed right now.</Muted>
      ) : (
        <Grid>
          {rows.map((l) => (
            <NftTile key={l.id} asset={l.asset} name={l.name} image={l.image} price={l.usd} sub={l.collectionName} />
          ))}
        </Grid>
      )}
      {q.hasNextPage ? (
        <Button
          small
          kind="ghost"
          title={q.isFetchingNextPage ? 'Loading…' : 'Show more'}
          onPress={() => q.fetchNextPage()}
        />
      ) : null}
    </Card>
  )
}

/** Newest offers across the marketplace (each opens its NFT or collection). */
export function OffersFeed() {
  const { user } = useSession()
  const q = useQuery({
    queryKey: ['feed', 'offers', user?.wallet],
    queryFn: () =>
      api<{ rows: Offer[] }>(withMe('/api/market/feed?kind=offers&limit=10', user?.wallet), { auth: false }),
  })
  if (!q.data?.rows.length) return null
  return (
    <Card style={{ gap: 4 }}>
      <T w="bold" style={{ fontSize: 20, marginBottom: 4 }}>
        Newest offers
      </T>
      {q.data.rows.map((o) => (
        <Pressable
          key={o.id}
          onPress={() =>
            o.asset
              ? router.push({ pathname: '/nft/[asset]', params: { asset: o.asset } })
              : router.push({ pathname: '/c/[slug]', params: { slug: o.slug! } })
          }
        >
          <OfferRow
            o={o}
            action={
              <Muted style={{ maxWidth: 120 }} numberOfLines={2}>
                {o.asset ? o.nftName || short(o.asset) : `${o.traits ? 'Trait offer' : 'Any'} · ${o.collectionName}`}
              </Muted>
            }
          />
        </Pressable>
      ))}
    </Card>
  )
}

type Overview = {
  totals: { listed: number; sales: number; volumeUsd: number }
  collections: {
    slug: string
    name: string
    image: string | null
    verified: boolean
    floorUsd: number | null
    listed: number
    volumeUsd: number
    topOfferUsd: number | null
    minting: boolean
  }[]
  page: number
  pages: number
}

/** Collections with their floor, listings and volume. */
export function TopCollections() {
  const q = useInfiniteQuery({
    queryKey: ['overview'],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => api<Overview>(`/api/market/overview?page=${pageParam}&limit=10`, { auth: false }),
    getNextPageParam: (l) => (l.page < l.pages ? l.page + 1 : undefined),
  })
  const first = q.data?.pages[0]
  const rows = (q.data?.pages ?? []).flatMap((p) => p.collections)
  return (
    <Card style={{ gap: 10 }}>
      <T w="bold" style={{ fontSize: 20 }}>
        Collections
      </T>
      {first ? (
        <Muted>{`${first.totals.listed.toLocaleString()} listed · ${first.totals.sales.toLocaleString()} sales · ${usd(first.totals.volumeUsd)} volume`}</Muted>
      ) : null}
      {q.isLoading ? <Loading /> : null}
      {rows.map((c, i) => (
        <Pressable
          key={c.slug}
          onPress={() => router.push({ pathname: '/c/[slug]', params: { slug: c.slug } })}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            paddingVertical: 8,
            borderTopWidth: i ? 1.5 : 0,
            borderColor: C.border,
          }}
        >
          <Image
            source={img(c.image) ? { uri: img(c.image) } : undefined}
            style={{
              width: 46,
              height: 46,
              borderRadius: 12,
              borderWidth: 2,
              borderColor: C.ink,
              backgroundColor: C.pinkSoft,
            }}
          />
          <View style={{ flex: 1, gap: 2 }}>
            <T w="semibold" numberOfLines={1}>
              {c.name}
              {c.verified ? <T style={{ color: '#4C8DFF' }}> ✔︎</T> : null}
            </T>
            <Muted>
              {c.listed.toLocaleString()} listed · {usd(c.volumeUsd)} vol
            </Muted>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 2 }}>
            <Muted style={{ fontSize: 11 }}>Floor</Muted>
            <T w="bold">{c.floorUsd != null ? usd(c.floorUsd) : '—'}</T>
          </View>
        </Pressable>
      ))}
      {q.hasNextPage ? (
        <Button
          small
          kind="ghost"
          title={q.isFetchingNextPage ? 'Loading…' : 'Show more'}
          onPress={() => q.fetchNextPage()}
        />
      ) : null}
    </Card>
  )
}
