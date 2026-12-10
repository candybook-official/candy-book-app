import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import * as Haptics from 'expo-haptics'
import { api, withMe } from '@/lib/api'
import { useSession } from '@/lib/session'
import { useNeedSignIn } from '@/lib/need'
import { usd } from '@/lib/format'
import { Button, Card, Loading, Muted, T } from '@/components/ui'
import { Field, Grid, NftTile, Segmented, Sheet, Stats } from '@/components/kit'
import { TxSheet, type Job, type TraitGroup } from '@/features/tx'
import { jobs } from '@/features/jobs'
import { OfferRow, type Offer } from '@/features/offers'
import { AuctionStrip } from '@/features/market-blocks'
import { C } from '@/constants/theme'

// A collection's marketplace: numbers, live auctions, listings (sort, load more), sweep, collection offers.

type Listing = {
  id: string
  asset: string
  name: string | null
  image: string | null
  usd: number
  rank: number | null
  busy: boolean
  mine: boolean
}
type MarketPage = {
  listed: number
  floorUsd: number | null
  sales: number
  volumeUsd: number
  royaltyPct: number
  supply: number | null
  traits: TraitGroup[]
  listings: Listing[]
  offers: Offer[]
  topOfferUsd: number | null
  page: number
  pages: number
}
const SORTS: [string, string][] = [
  ['price', 'Lowest'],
  ['price-desc', 'Highest'],
  ['new', 'Newest'],
  ['rarity', 'Rarest'],
]

export function CollectionMarket({
  c,
}: {
  c: { id: string; slug: string; name: string; supply: number; collectionAddress: string | null; external: boolean }
}) {
  const { user } = useSession()
  const need = useNeedSignIn()
  const qc = useQueryClient()
  const [sort, setSort] = useState('price')
  const [job, setJob] = useState<Job | null>(null)
  const [sweep, setSweep] = useState(false)
  const q = useInfiniteQuery({
    queryKey: ['c-market', c.slug, sort, user?.wallet],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      api<MarketPage>(withMe(`/api/c/${c.slug}/market?page=${pageParam}&limit=12&sort=${sort}`, user?.wallet), {
        auth: false,
      }),
    getNextPageParam: (last) => (last.page < last.pages ? last.page + 1 : undefined),
  })
  const first = q.data?.pages[0]
  const listings = (q.data?.pages ?? []).flatMap((p) => p.listings)
  const done = (changed: boolean) => {
    setJob(null)
    if (changed) qc.invalidateQueries({ queryKey: ['c-market', c.slug] })
  }

  return (
    <>
      <AuctionStrip collectionId={c.id} />
      <Card style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T w="bold" style={{ fontSize: 20 }}>
            Marketplace
          </T>
          <WatchStar collectionId={c.id} />
        </View>
        {first ? (
          <Stats
            items={[
              ['Floor', first.floorUsd != null ? usd(first.floorUsd) : '—'],
              ['Listed', first.listed.toLocaleString()],
              ['Top offer', first.topOfferUsd != null ? usd(first.topOfferUsd) : '—'],
              ['Volume', usd(first.volumeUsd)],
            ]}
          />
        ) : null}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button
            small
            kind="lilac"
            title="Make an offer"
            style={{ flex: 1 }}
            onPress={() => need(() => setJob(jobs.offerCollection(c, first?.traits ?? null)))}
          />
          {first?.listed ? (
            <Button small kind="mint" title="Sweep" style={{ flex: 1 }} onPress={() => need(() => setSweep(true))} />
          ) : null}
        </View>
        <Segmented options={SORTS} value={sort} onChange={setSort} />
        {q.isLoading ? (
          <Loading />
        ) : !listings.length ? (
          <Muted>Nothing listed yet. Holders can list from their NFT&apos;s page.</Muted>
        ) : (
          <Grid>
            {listings.map((l) => (
              <NftTile
                key={l.id}
                asset={l.asset}
                name={l.name}
                image={l.image}
                price={l.usd}
                sub={l.mine ? 'yours' : l.rank ? `#${l.rank}` : undefined}
              />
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

      {first?.offers.length ? (
        <Card style={{ gap: 4 }}>
          <T w="bold" style={{ fontSize: 18, marginBottom: 4 }}>
            Collection offers
          </T>
          {first.offers.slice(0, 10).map((o) => (
            <OfferRow
              key={o.id}
              o={o}
              action={
                o.mine ? (
                  <Button
                    small
                    kind="ghost"
                    title="Cancel"
                    disabled={o.busy}
                    onPress={() => setJob(jobs.cancelOffer(o))}
                  />
                ) : c.collectionAddress ? (
                  <Button
                    small
                    title="Accept"
                    disabled={o.busy}
                    onPress={() => need(() => setJob(jobs.acceptPick(o, c.collectionAddress!)))}
                  />
                ) : null
              }
            />
          ))}
        </Card>
      ) : null}

      {job ? <TxSheet job={job} onClose={done} /> : null}
      {sweep ? <SweepSheet c={c} onClose={() => setSweep(false)} onRun={(j) => (setSweep(false), setJob(j))} /> : null}
    </>
  )
}

const GROUP = 25

function SweepSheet({
  c,
  onClose,
  onRun,
}: {
  c: { id: string; name: string }
  onClose: () => void
  onRun: (j: Job) => void
}) {
  const [count, setCount] = useState('5')
  const [over, setOver] = useState(false)
  const [sort, setSort] = useState('price')
  const n = Math.max(1, Number(count) || 1)
  return (
    <Sheet title={`Sweep ${c.name}`} onClose={onClose}>
      <Field
        label="How many"
        value={count}
        keyboardType="number-pad"
        onChangeText={(v) => {
          const d = v.replace(/\D/g, '').slice(0, 4)
          if (Number(d) > GROUP) {
            setCount(String(GROUP))
            setOver(true)
          } else {
            setCount(d)
            setOver(false)
          }
        }}
        note={
          over
            ? "That's as many as you can buy in one go."
            : 'The cheapest listings first. Your wallet approves them all at once.'
        }
      />
      <Segmented
        options={[
          ['price', 'Cheapest'],
          ['rarity', 'Rarest'],
          ['new', 'Newest'],
        ]}
        value={sort}
        onChange={setSort}
      />
      <Button title={`Continue`} onPress={() => onRun(jobs.sweep(c, n, sort, {}))} />
    </Sheet>
  )
}

/** ☆ Watch: keeps the collection on your watchlist (signing in first if needed). */
export function WatchStar({ collectionId }: { collectionId: string }) {
  const { user } = useSession()
  const need = useNeedSignIn()
  const qc = useQueryClient()
  const q = useQuery({
    queryKey: ['watch', collectionId, user?.wallet],
    enabled: Boolean(user),
    queryFn: () => api<{ watched: boolean }>(`/api/watchlist?c=${collectionId}`),
  })
  const on = Boolean(q.data?.watched)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={on ? 'Remove from your watchlist' : 'Add to your watchlist'}
      onPress={() =>
        need(async () => {
          Haptics.selectionAsync().catch(() => undefined)
          await api('/api/watchlist', { body: { collectionId, watch: !on } }).catch(() => undefined)
          q.refetch()
          qc.invalidateQueries({ queryKey: ['watchlist'] })
        })
      }
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 999,
        borderWidth: 2,
        borderColor: C.ink,
        backgroundColor: on ? C.yellow : C.surface,
      }}
    >
      <T w="bold">{on ? '★' : '☆'}</T>
      <T w="semibold" style={{ fontSize: 13 }}>
        {on ? 'Watching' : 'Watch'}
      </T>
    </Pressable>
  )
}
