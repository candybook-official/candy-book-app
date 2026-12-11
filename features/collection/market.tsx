import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { api, withMe } from '@/lib/api'
import { useSession } from '@/lib/session'
import { useNeedSignIn } from '@/lib/need'
import { img, short, usd } from '@/lib/format'
import { openWeb } from '@/lib/links'
import { Button, Card, Loading, Muted, T } from '@/components/ui'
import { Field, Sheet, Stats } from '@/components/kit'
import { TxSheet, type Job, type TraitGroup } from '@/features/tx'
import { jobs } from '@/features/jobs'
import { OfferRow, type Offer } from '@/features/offers'
import { AuctionStrip } from '@/features/market-blocks'
import { BatchSheet, batchJobs, type BatchJob } from '@/features/batch'
import { SweepSheet } from '@/features/collection/sweep'
import {
  ActiveFilters,
  Dropdown,
  FilterButton,
  MiniSearch,
  Pager,
  Tile,
  Tiles,
  ago,
  traitQuery,
  type Traits,
} from '@/features/collection/shared'
import { C } from '@/constants/theme'
import { formatError } from '@/utils/format-error'

// A collection's marketplace (same as the website): holders' listings with search, price range, traits, sort,
// pages, a cart and sweep; then the numbers, buy floor, collection offers, the 30-day chart, live auctions,
// open collection offers and recent sales.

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
type MarketData = {
  listed: number
  floorUsd: number | null
  floorSource: 'listings' | 'pool' | 'mint' | null
  topOfferUsd: number | null
  volumeUsd: number
  royaltyPct: number
  supply: number | null
  traits: TraitGroup[]
  rarity: boolean
  listings: Listing[]
  offers: Offer[]
  recent: { asset: string; name: string | null; image: string | null; usd: number; at: string; signature: string }[]
  matched: number
  page: number
  pages: number
}
type C0 = {
  id: string
  slug: string
  name: string
  supply: number
  creator?: string
  collectionAddress: string | null
  suspended: boolean
}

function useMarket(
  c: C0,
  o: {
    page?: number
    limit?: number
    sort?: string
    traits?: Traits
    q?: string
    min?: string
    max?: string
    tick?: number
  },
) {
  const { user } = useSession()
  const { page = 1, limit = 1, sort = 'price', traits = {}, q = '', min = '', max = '', tick = 0 } = o
  return useQuery({
    queryKey: ['c-market', c.slug, page, limit, sort, traits, q, min, max, tick, user?.wallet],
    enabled: Boolean(c.collectionAddress),
    placeholderData: (prev) => prev,
    queryFn: () =>
      api<MarketData>(
        withMe(
          `/api/c/${encodeURIComponent(c.slug)}/market?page=${page}&limit=${limit}&sort=${sort}${traitQuery(traits)}${q ? `&q=${encodeURIComponent(q)}` : ''}${min ? `&min=${min}` : ''}${max ? `&max=${max}` : ''}`,
          user?.wallet,
        ),
        { auth: false },
      ),
  })
}

function Reprice({ listing, onClose }: { listing: Listing; onClose: (changed: boolean) => void }) {
  const [price, setPrice] = useState(String(listing.usd))
  const [error, setError] = useState('')
  return (
    <Sheet title={`New price for ${listing.name || 'your NFT'}`} onClose={() => onClose(false)}>
      <Field
        label="Price in USD"
        prefix="$"
        value={price}
        onChangeText={(v) => setPrice(v.replace(/[^0-9.]/g, ''))}
        keyboardType="decimal-pad"
        autoFocus
      />
      {error ? <T style={{ color: C.down }}>{error}</T> : null}
      <Button
        title="Save price"
        disabled={!(Number(price) > 0)}
        onPress={async () => {
          setError('')
          try {
            await api('/api/market/price', { body: { listingId: listing.id, usd: price } })
            onClose(true)
          } catch (e) {
            setError(formatError(e))
          }
        }}
      />
    </Sheet>
  )
}

function PriceRange({
  min,
  max,
  onChange,
}: {
  min: string
  max: string
  onChange: (min: string, max: string) => void
}) {
  const [a, setA] = useState(min)
  const [b, setB] = useState(max)
  useEffect(() => {
    const t = setTimeout(() => (a !== min || b !== max) && onChange(a, b), 450)
    return () => clearTimeout(t)
  }, [a, b, min, max, onChange])
  const clean = (v: string) => v.replace(/[^0-9.]/g, '').slice(0, 10)
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <Field
        style={{ flex: 1 }}
        prefix="$"
        value={a}
        onChangeText={(v) => setA(clean(v))}
        placeholder="Min"
        keyboardType="decimal-pad"
      />
      <Field
        style={{ flex: 1 }}
        prefix="$"
        value={b}
        onChangeText={(v) => setB(clean(v))}
        placeholder="Max"
        keyboardType="decimal-pad"
      />
    </View>
  )
}

export function HolderListings({ c, onTraded }: { c: C0; onTraded: () => void }) {
  const need = useNeedSignIn()
  const [page, setPage] = useState(1)
  const [sort, setSort] = useState('price')
  const [traits, setTraits] = useState<Traits>({})
  const [q, setQ] = useState('')
  const [range, setRange] = useState({ min: '', max: '' })
  const [cart, setCart] = useState<Listing[]>([])
  const [tick, setTick] = useState(0)
  const [job, setJob] = useState<Job | null>(null)
  const [batch, setBatch] = useState<BatchJob | null>(null)
  const [edit, setEdit] = useState<Listing | null>(null)
  const [sweep, setSweep] = useState(false)
  const r = useMarket(c, { page, limit: 12, sort, traits, q, min: range.min, max: range.max, tick })
  const d = r.data
  if (!c.collectionAddress || !d || !d.listed) return null
  const reset =
    <V,>(set: (v: V) => void) =>
    (v: V) => (set(v), setPage(1))
  const after = (changed: boolean, wasCart = false) => {
    setJob(null)
    setBatch(null)
    setEdit(null)
    if (changed) {
      if (wasCart) setCart([])
      setTick((t) => t + 1)
      onTraded()
    }
  }
  const inCart = (l: Listing) => cart.some((x) => x.id === l.id)
  const toggle = (l: Listing) =>
    setCart((list) => (list.some((x) => x.id === l.id) ? list.filter((x) => x.id !== l.id) : [...list, l]))
  const searching = Boolean(q || range.min || range.max || Object.keys(traits).length)
  const cartTotal = cart.reduce((s, l) => s + l.usd, 0)
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <T w="bold" style={{ fontSize: 20 }}>
            Listed by holders
          </T>
          <Muted>{d.listed.toLocaleString('en-US')} listed</Muted>
        </View>
        {!c.suspended ? <Button small title="Sweep" onPress={() => need(() => setSweep(true))} /> : null}
      </View>
      <MiniSearch value={q} onChange={reset(setQ)} />
      <PriceRange min={range.min} max={range.max} onChange={(min, max) => (setRange({ min, max }), setPage(1))} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <FilterButton traits={d.traits ?? []} picked={traits} onChange={reset(setTraits)} />
        <Dropdown
          title="Sort"
          value={sort}
          options={[
            ['price', 'Price: low to high'] as [string, string],
            ['price-desc', 'Price: high to low'],
            ...(d.rarity ? ([['rarity', 'Rarest first']] as [string, string][]) : []),
            ['new', 'Newest'],
          ]}
          onChange={reset(setSort)}
        />
      </View>
      <ActiveFilters picked={traits} onChange={reset(setTraits)} />
      {d.listings.length ? (
        <Tiles>
          {d.listings.map((l) => (
            <Tile
              key={l.id}
              image={l.image}
              name={l.name}
              rank={l.rank}
              asset={l.asset}
              selected={inCart(l)}
              sub={l.mine ? 'Yours' : undefined}
            >
              {l.mine ? (
                <View style={{ gap: 4 }}>
                  <Button
                    kind="ghost"
                    small
                    title={`Edit ${usd(l.usd)}`}
                    disabled={l.busy}
                    onPress={() => setEdit(l)}
                  />
                  <Button kind="ghost" small title="Delist" disabled={l.busy} onPress={() => setJob(jobs.delist(l))} />
                </View>
              ) : (
                <View style={{ gap: 4 }}>
                  <Button
                    small
                    title={l.busy ? 'Being bought…' : `Buy ${usd(l.usd)}`}
                    disabled={l.busy}
                    onPress={() => need(() => setJob(jobs.buy(l)))}
                  />
                  {!l.busy && !c.suspended ? (
                    <Button
                      kind={inCart(l) ? 'mint' : 'ghost'}
                      small
                      title={inCart(l) ? '✓ In cart' : '+ Cart'}
                      onPress={() => need(() => toggle(l))}
                    />
                  ) : null}
                </View>
              )}
            </Tile>
          ))}
        </Tiles>
      ) : (
        <Muted>{searching ? 'No listings match that.' : 'No listings match those traits.'}</Muted>
      )}
      <Pager page={d.page} pages={d.pages} onPage={setPage} />
      {cart.length ? (
        <Card tint={C.yellow} style={{ gap: 8 }}>
          <T w="bold">
            Cart: {cart.length} NFT{cart.length === 1 ? '' : 's'} · {usd(cartTotal)}
          </T>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button style={{ flex: 1 }} kind="ghost" small title="Clear" onPress={() => setCart([])} />
            <Button style={{ flex: 1 }} small title="Buy all" onPress={() => setBatch(batchJobs.buySet(cart))} />
          </View>
        </Card>
      ) : null}
      {sweep ? (
        <SweepSheet
          c={c}
          source="listings"
          traits={d.traits ?? []}
          initial={traits}
          onClose={() => setSweep(false)}
          onStart={(j) => {
            setSweep(false)
            setBatch(j)
          }}
        />
      ) : null}
      {job ? <TxSheet job={job} onClose={(ch) => after(ch)} /> : null}
      {batch ? (
        <BatchSheet job={batch} onClose={(ch) => after(ch, batch.title.startsWith('Buy ') && cart.length > 0)} />
      ) : null}
      {edit ? <Reprice listing={edit} onClose={(ch) => after(ch)} /> : null}
    </Card>
  )
}

type Plan = {
  available: number
  count: number
  listings: number
  pool: number
  mint: number
  phase: number | null
  totalUsd: number
  fromUsd: number | null
  toUsd: number | null
}

function FloorSheet({
  c,
  refCode,
  onClose,
  onStart,
}: {
  c: C0
  refCode?: string | null
  onClose: () => void
  onStart: (j: BatchJob) => void
}) {
  const need = useNeedSignIn()
  const [count, setCount] = useState('1')
  const [over, setOver] = useState(false)
  const n = Math.max(1, Number(count) || 1)
  const q = useQuery({
    queryKey: ['floor-plan', c.slug, n],
    placeholderData: (prev) => prev,
    queryFn: () => api<Plan>(`/api/c/${encodeURIComponent(c.slug)}/floor?count=${n}`),
  })
  const plan = q.data
  // Asked for more than there are: show the most (without the number) and a note.
  useEffect(() => {
    if (plan && n > Math.max(1, plan.available)) {
      const most = String(Math.max(1, plan.available))
      void Promise.resolve().then(() => {
        setCount(most)
        setOver(true)
      })
    }
  }, [plan, n])
  const parts = plan
    ? [
        plan.listings && `${plan.listings.toLocaleString('en-US')} from holder listings`,
        plan.pool && `${plan.pool.toLocaleString('en-US')} from the pool`,
        plan.mint && `${plan.mint.toLocaleString('en-US')} minted (random)`,
      ].filter(Boolean)
    : []
  return (
    <Sheet title="Buy floor" onClose={onClose}>
      <Muted>
        Buys the cheapest ones in {c.name} right now, wherever they are: holders&apos; listings, the pool or the mint.
      </Muted>
      <Field
        label="How many"
        value={count}
        onChangeText={(v) => (setOver(false), setCount(v.replace(/\D/g, '').slice(0, 7)))}
        keyboardType="number-pad"
        note={over ? "That's the most you can buy right now." : undefined}
      />
      <Card style={{ gap: 6 }}>
        {q.error ? (
          <T>{(q.error as Error).message}</T>
        ) : !plan ? (
          <Muted>Finding the floor…</Muted>
        ) : plan.count ? (
          <>
            <Muted>{parts.join(' · ')}</Muted>
            <Muted>
              {plan.fromUsd === plan.toUsd
                ? `${usd(plan.fromUsd ?? 0)} each`
                : `${usd(plan.fromUsd ?? 0)} to ${usd(plan.toUsd ?? 0)} each`}
            </Muted>
            <T w="bold">Total {usd(plan.totalUsd)} + fee</T>
          </>
        ) : (
          <T>Nothing is for sale or mintable right now.</T>
        )}
      </Card>
      <Button
        title={plan?.count ? `Buy ${plan.count.toLocaleString('en-US')} for ${usd(plan.totalUsd)}` : 'Buy'}
        disabled={!plan?.count}
        onPress={() => need(() => plan && onStart(batchJobs.floor(c, plan, refCode)))}
      />
      <Muted>
        Paid in $CANDYBOOK at the live price, plus the fee. Your wallet approves them in groups, one prompt per group.
      </Muted>
    </Sheet>
  )
}

function Chart({ slug, tick }: { slug: string; tick: number }) {
  const q = useQuery({
    queryKey: ['market-history', slug, tick],
    queryFn: () =>
      api<{ days: { day: string; volumeUsd: number; sales: number; floorUsd: number | null }[] }>(
        `/api/c/${encodeURIComponent(slug)}/market/history`,
        { auth: false },
      ),
  })
  const days = q.data?.days ?? []
  if (!days.some((d) => d.volumeUsd > 0 || d.floorUsd != null)) return null
  const maxVol = Math.max(1, ...days.map((d) => d.volumeUsd))
  const floors = days.map((d) => d.floorUsd).filter((v): v is number => v != null)
  const maxF = Math.max(1, ...floors)
  return (
    <View style={{ gap: 6 }}>
      <Muted>Last 30 days · bars: volume · dots: floor</Muted>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 90, gap: 2 }}>
        {days.map((d) => (
          <View key={d.day} style={{ flex: 1, height: '100%', justifyContent: 'flex-end' }}>
            {d.floorUsd != null ? (
              <View
                style={{
                  position: 'absolute',
                  left: '25%',
                  width: 5,
                  height: 5,
                  borderRadius: 3,
                  backgroundColor: C.pinkDeep,
                  bottom: `${(d.floorUsd / maxF) * 92}%`,
                }}
              />
            ) : null}
            <View
              style={{
                height: `${Math.max(2, (d.volumeUsd / maxVol) * 100)}%`,
                backgroundColor: d.volumeUsd ? C.lilac : C.border,
                borderTopLeftRadius: 2,
                borderTopRightRadius: 2,
              }}
            />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Muted style={{ fontSize: 11 }}>{days[0]?.day.slice(5)}</Muted>
        <Muted style={{ fontSize: 11 }}>{days[days.length - 1]?.day.slice(5)}</Muted>
      </View>
    </View>
  )
}

/** Shows a short list a few rows at a time. */
function usePaged<V>(items: V[], size = 5) {
  const [page, setPage] = useState(1)
  const pages = Math.max(1, Math.ceil(items.length / size))
  const p = Math.min(page, pages)
  return { rows: items.slice((p - 1) * size, p * size), page: p, pages, setPage }
}

export function MarketSection({ c, refCode, onTraded }: { c: C0; refCode?: string | null; onTraded: () => void }) {
  const { user } = useSession()
  const need = useNeedSignIn()
  const [tick, setTick] = useState(0)
  const [job, setJob] = useState<Job | null>(null)
  const [batch, setBatch] = useState<BatchJob | null>(null)
  const [floor, setFloor] = useState(false)
  const r = useMarket(c, { tick })
  const d = r.data
  const offers = usePaged(d?.offers ?? [])
  const sales = usePaged(d?.recent ?? [])
  if (!c.collectionAddress) return null
  if (!d) return <Loading label="Loading the marketplace" />
  const after = (changed: boolean) => {
    setJob(null)
    setBatch(null)
    if (changed) {
      setTick((t) => t + 1)
      onTraded()
    }
  }
  return (
    <Card style={{ gap: 12 }}>
      <T w="bold" style={{ fontSize: 20 }}>
        Marketplace
      </T>
      {!c.suspended ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {d.floorUsd != null ? (
            <Button style={{ flex: 1 }} small title="Buy floor" onPress={() => setFloor(true)} />
          ) : null}
          {!(user?.wallet && user.wallet === c.creator) ? (
            <Button
              style={{ flex: 1 }}
              small
              kind="lilac"
              title="Make a collection offer"
              onPress={() => need(() => setJob(jobs.offerCollection(c, d.traits)))}
            />
          ) : null}
        </View>
      ) : null}
      <Stats
        items={[
          [
            'Floor',
            d.floorUsd != null
              ? `${usd(d.floorUsd)}${d.floorSource && d.floorSource !== 'listings' ? (d.floorSource === 'pool' ? ' (pool)' : ' (mint)') : ''}`
              : '—',
          ],
          ['Top offer', d.topOfferUsd != null ? usd(d.topOfferUsd) : '—'],
          ['Listed', d.listed.toLocaleString('en-US')],
          ['Volume', usd(d.volumeUsd)],
        ]}
      />
      {d.royaltyPct ? <Muted>{d.royaltyPct}% of every sale goes to the creator.</Muted> : null}
      <Chart slug={c.slug} tick={tick} />
      <AuctionStrip collectionId={c.id} />
      {!d.listed ? (
        <Muted>Nothing listed yet. Holders can list from their NFTs above or from the NFT&apos;s page.</Muted>
      ) : null}
      {d.offers.length ? (
        <View style={{ gap: 4 }}>
          <T w="bold" style={{ fontSize: 17 }}>
            Collection offers
          </T>
          <Muted>
            For any NFT in this collection, or only ones with certain traits. Holders accept with one they own.
          </Muted>
          {offers.rows.map((o) => (
            <OfferRow
              key={o.id}
              o={o}
              action={
                o.mine ? (
                  <Button
                    kind="ghost"
                    small
                    title="Cancel"
                    disabled={o.busy}
                    onPress={() => setJob(jobs.cancelOffer(o))}
                  />
                ) : (
                  <Button
                    small
                    title={o.busy ? 'Busy…' : 'Accept'}
                    disabled={o.busy}
                    onPress={() => need(() => setJob(jobs.acceptPick(o, c.collectionAddress!)))}
                  />
                )
              }
            />
          ))}
          <Pager page={offers.page} pages={offers.pages} onPage={offers.setPage} />
        </View>
      ) : null}
      {d.recent.length ? (
        <View style={{ gap: 4 }}>
          <T w="bold" style={{ fontSize: 17 }}>
            Recent sales
          </T>
          {sales.rows.map((s) => (
            <View
              key={s.signature}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                paddingVertical: 6,
                borderTopWidth: 1,
                borderColor: C.border,
              }}
            >
              <Pressable
                onPress={() => router.push({ pathname: '/nft/[asset]', params: { asset: s.asset } })}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}
              >
                <View
                  style={{ width: 36, height: 36, borderRadius: 8, overflow: 'hidden', backgroundColor: C.pinkSoft }}
                >
                  {s.image ? <Image source={{ uri: img(s.image)! }} style={{ width: '100%', height: '100%' }} /> : null}
                </View>
                <T numberOfLines={1} style={{ flex: 1 }}>
                  {s.name || short(s.asset)}
                </T>
              </Pressable>
              <Pressable onPress={() => void openWeb(`https://solscan.io/tx/${s.signature}`)}>
                <T w="bold">{usd(s.usd)}</T>
                <Muted style={{ fontSize: 11 }}>{ago(s.at)}</Muted>
              </Pressable>
            </View>
          ))}
          <Pager page={sales.page} pages={sales.pages} onPage={sales.setPage} />
        </View>
      ) : null}
      {floor ? (
        <FloorSheet
          c={c}
          refCode={refCode}
          onClose={() => setFloor(false)}
          onStart={(j) => {
            setFloor(false)
            setBatch(j)
          }}
        />
      ) : null}
      {job ? <TxSheet job={job} onClose={after} /> : null}
      {batch ? <BatchSheet job={batch} onClose={after} /> : null}
    </Card>
  )
}

export { Tile, Tiles }
