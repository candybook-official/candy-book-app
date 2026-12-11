import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { router } from 'expo-router'
import Clipboard from '@react-native-clipboard/clipboard'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'
import { short, usd } from '@/lib/format'
import { Button, Card, Muted, T } from '@/components/ui'
import { Field, Sheet, Stats } from '@/components/kit'
import { TxSheet, type Job } from '@/features/tx'
import { jobs } from '@/features/jobs'
import { BatchSheet, batchJobs, type BatchJob } from '@/features/batch'
import { MiniSearch, Pager, Tile, Tiles, ago } from '@/features/collection/shared'
import type { PoolInfo } from '@/features/collection/pool'
import type { Nft } from '@/lib/types'
import { AppConfig } from '@/constants/app-config'
import { C } from '@/constants/theme'

// The rest of a collection page: your NFTs from it, share-and-earn, recently minted and the analytics.

const PAGE = 12

export function YourNfts({
  c,
  pool,
  onTraded,
}: {
  c: { id: string; slug: string; royaltyPct: number; collectionAddress: string | null }
  pool: PoolInfo | null
  onTraded: () => void
}) {
  const { user } = useSession()
  const [page, setPage] = useState(1)
  const [job, setJob] = useState<Job | null>(null)
  const [batch, setBatch] = useState<BatchJob | null>(null)
  const [bulk, setBulk] = useState(false)
  const q = useQuery({
    queryKey: ['my-nfts', user?.wallet, c.collectionAddress],
    enabled: Boolean(user?.wallet && c.collectionAddress),
    queryFn: () => api<{ nfts: Nft[] }>(`/api/my-nfts?collection=${c.collectionAddress}`),
  })
  const nfts = q.data?.nfts ?? []
  if (!user?.wallet || !c.collectionAddress || !nfts.length) return null
  const pages = Math.max(1, Math.ceil(nfts.length / PAGE))
  const p = Math.min(page, pages)
  const after = (changed: boolean) => {
    setJob(null)
    setBatch(null)
    if (changed) {
      void q.refetch()
      onTraded()
    }
  }
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T w="bold" style={{ fontSize: 20 }}>
          Your NFTs ({nfts.length})
        </T>
        {nfts.length > 1 ? <Button kind="ghost" small title="List several" onPress={() => setBulk(true)} /> : null}
      </View>
      <Tiles>
        {nfts.slice((p - 1) * PAGE, p * PAGE).map((n) => (
          <Tile key={n.id} image={n.image} name={n.name} asset={n.id}>
            <Button small title="List" onPress={() => setJob(jobs.list({ asset: n.id, name: n.name }, c.royaltyPct))} />
            {pool && pool.circulating > 0 ? (
              <Button
                kind="ghost"
                small
                title={`Sell ${usd(pool.sellNetUsd)}`}
                onPress={() => setJob(jobs.poolSell(c.id, n.id, n.name))}
              />
            ) : null}
          </Tile>
        ))}
      </Tiles>
      <Pager page={p} pages={pages} onPage={setPage} />
      {bulk ? (
        <BulkList
          nfts={nfts}
          royaltyPct={c.royaltyPct}
          onClose={() => setBulk(false)}
          onStart={(j) => {
            setBulk(false)
            setBatch(j)
          }}
        />
      ) : null}
      {job ? <TxSheet job={job} onClose={after} /> : null}
      {batch ? <BatchSheet job={batch} onClose={after} /> : null}
    </Card>
  )
}

/** List several at once: pick them, one price each (or the same for all). */
function BulkList({
  nfts,
  royaltyPct,
  onClose,
  onStart,
}: {
  nfts: Nft[]
  royaltyPct: number
  onClose: () => void
  onStart: (j: BatchJob) => void
}) {
  const [picked, setPicked] = useState<string[]>([])
  const [all, setAll] = useState('')
  const [prices, setPrices] = useState<Record<string, string>>({})
  const priceOf = (id: string) => Number(prices[id] || all) || 0
  const ready = picked.length > 0 && picked.every((id) => priceOf(id) > 0)
  const clean = (v: string) => v.replace(/[^0-9.]/g, '').slice(0, 10)
  return (
    <Sheet title="List several" onClose={onClose}>
      <Muted>
        Tap the ones to list. Buyers pay in ${AppConfig.tokenSymbol} at the live price.
        {royaltyPct ? ` ${royaltyPct}% of each sale goes to the creator as royalty.` : ''}
      </Muted>
      <Field
        label="Same price for all"
        prefix="$"
        value={all}
        onChangeText={(v) => setAll(clean(v))}
        placeholder="0.00"
        keyboardType="decimal-pad"
      />
      <Tiles>
        {nfts.map((n) => {
          const on = picked.includes(n.id)
          return (
            <Tile
              key={n.id}
              image={n.image}
              name={n.name}
              selected={on}
              onPress={() => setPicked((l) => (on ? l.filter((x) => x !== n.id) : [...l, n.id]))}
            >
              {on ? (
                <Field
                  prefix="$"
                  value={prices[n.id] ?? ''}
                  onChangeText={(v) => setPrices((p) => ({ ...p, [n.id]: clean(v) }))}
                  placeholder={all || 'Price'}
                  keyboardType="decimal-pad"
                />
              ) : null}
            </Tile>
          )
        })}
      </Tiles>
      <Button
        title={picked.length ? `List ${picked.length}` : 'Pick some to list'}
        disabled={!ready}
        onPress={() => onStart(batchJobs.bulkList(picked.map((id) => ({ asset: id, usd: priceOf(id) }))))}
      />
    </Sheet>
  )
}

export function ShareBox({ c }: { c: { slug: string; referralPct: number; phase: string } }) {
  const { user } = useSession()
  const [copied, setCopied] = useState(false)
  if (!c.referralPct || c.phase === 'ended' || !user?.wallet) return null
  const link = `${AppConfig.uri}/c/${c.slug}?ref=${user.wallet}`
  return (
    <Card style={{ gap: 8 }}>
      <T w="bold" style={{ fontSize: 20 }}>
        Share and earn {c.referralPct}%
      </T>
      <Muted>
        Earn {c.referralPct}% of the mint price, paid straight to your wallet, for every mint through your link. You
        need ${AppConfig.tokenSymbol} in your wallet to receive it.
      </Muted>
      <T selectable w="semibold" numberOfLines={2}>
        {link}
      </T>
      <Button
        kind="ghost"
        small
        title={copied ? 'Copied ✓' : 'Copy my link'}
        onPress={() => {
          Clipboard.setString(link)
          setCopied(true)
          setTimeout(() => setCopied(false), 1500)
        }}
      />
    </Card>
  )
}

type MintedPage = {
  items: { asset: string; name: string | null; image: string | null; wallet: string; at: string }[]
  total: number
  page: number
  pages: number
}

export function RecentMints({ c }: { c: { slug: string; minted: number } }) {
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const r = useQuery({
    queryKey: ['minted', c.slug, page, q, c.minted],
    placeholderData: (prev) => prev,
    queryFn: () =>
      api<MintedPage>(
        `/api/c/${encodeURIComponent(c.slug)}/minted?page=${page}&limit=${PAGE}${q ? `&q=${encodeURIComponent(q)}` : ''}`,
        { auth: false },
      ),
  })
  const d = r.data
  if (!d || (!d.total && !q)) return null
  return (
    <Card style={{ gap: 12 }}>
      <View>
        <T w="bold" style={{ fontSize: 20 }}>
          Recently minted
        </T>
        <Muted>
          {d.total.toLocaleString('en-US')} {q ? 'match' : 'minted'}
        </Muted>
      </View>
      <MiniSearch value={q} onChange={(v) => (setQ(v), setPage(1))} placeholder="Search name, # or wallet" />
      {d.items.length ? (
        <Tiles>
          {d.items.map((it) => (
            <Tile
              key={it.asset}
              image={it.image}
              name={it.name || 'Minted NFT'}
              sub={`${short(it.wallet)} · ${ago(it.at)}`}
              asset={it.asset}
            />
          ))}
        </Tiles>
      ) : (
        <Muted>No mints match “{q}”.</Muted>
      )}
      <Pager page={d.page} pages={d.pages} onPage={setPage} />
    </Card>
  )
}

export type AnalyticsData = {
  minted: number
  supply: number
  remaining: number
  filledPct: number
  buyers: number
  airdrops: number
  volumeUsd: number
  holderMints: number
  avgPerBuyer: number
  phases: { idx: number; name: string; mints: number; volumeUsd: number }[]
  daily: { day: string; mints: number; volumeUsd: number }[]
  recent: { wallet: string; at: string; airdrop: boolean }[]
  topMinters: { wallet: string; mints: number }[]
  topReferrers: { wallet: string; mints: number }[]
  traits: { trait: string; values: { value: string; pct: number; count: number }[] }[]
}

function WalletList({
  title,
  rows,
  right,
  empty,
}: {
  title: string
  rows: { wallet: string }[]
  right: (r: any) => string
  empty: string
}) {
  return (
    <View style={{ gap: 4 }}>
      <T w="bold" style={{ fontSize: 17 }}>
        {title}
      </T>
      {rows.length ? (
        rows.map((r, i) => (
          <Pressable
            key={`${r.wallet}-${i}`}
            onPress={() => router.push({ pathname: '/u/[wallet]', params: { wallet: r.wallet } })}
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              gap: 8,
              paddingVertical: 5,
              borderTopWidth: 1,
              borderColor: C.border,
            }}
          >
            <T w="semibold">{short(r.wallet)}</T>
            <Muted numberOfLines={1} style={{ flexShrink: 1 }}>
              {right(r)}
            </Muted>
          </Pressable>
        ))
      ) : (
        <Muted>{empty}</Muted>
      )}
    </View>
  )
}

export function Analytics({ a, referrals }: { a: AnalyticsData; referrals: boolean }) {
  const [trait, setTrait] = useState(0)
  const maxDay = Math.max(1, ...a.daily.map((d) => d.mints))
  const t = a.traits[Math.min(trait, a.traits.length - 1)]
  const maxPct = t ? Math.max(1, ...t.values.map((v) => v.pct)) : 1
  return (
    <View style={{ gap: 16 }}>
      <T w="bold" style={{ fontSize: 24 }}>
        Analytics
      </T>
      <Stats
        items={[
          ['Minted', `${a.filledPct}%`],
          ['Buyers', a.buyers.toLocaleString('en-US')],
          ['Mint volume', usd(a.volumeUsd)],
          ['Left', a.remaining.toLocaleString('en-US')],
        ]}
      />
      <Muted>
        {a.minted.toLocaleString('en-US')} of {a.supply.toLocaleString('en-US')} minted
        {a.airdrops ? ` (${a.airdrops} airdropped)` : ''} · {a.avgPerBuyer} each on average · holder-rate mints:{' '}
        {a.holderMints}
      </Muted>
      {a.phases.length > 1 ? (
        <Card style={{ gap: 4 }}>
          <T w="bold" style={{ fontSize: 17 }}>
            By phase
          </T>
          {a.phases.map((p) => (
            <View
              key={p.idx}
              style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, paddingVertical: 4 }}
            >
              <T>{p.name}</T>
              <Muted>
                {p.mints.toLocaleString('en-US')} mints · {usd(p.volumeUsd)}
              </Muted>
            </View>
          ))}
        </Card>
      ) : null}
      <Card style={{ gap: 8 }}>
        <T w="bold" style={{ fontSize: 17 }}>
          Mints per day
        </T>
        {a.daily.length ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 100, gap: 3 }}>
              {a.daily.slice(-30).map((d) => (
                <View
                  key={d.day}
                  style={{
                    flex: 1,
                    height: `${Math.max(4, (d.mints / maxDay) * 100)}%`,
                    backgroundColor: C.pink,
                    borderTopLeftRadius: 3,
                    borderTopRightRadius: 3,
                  }}
                />
              ))}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Muted style={{ fontSize: 11 }}>{a.daily.slice(-30)[0]?.day.slice(5)}</Muted>
              <Muted style={{ fontSize: 11 }}>{a.daily[a.daily.length - 1]?.day.slice(5)}</Muted>
            </View>
          </>
        ) : (
          <Muted>No mints yet.</Muted>
        )}
      </Card>
      <Card style={{ gap: 14 }}>
        <WalletList
          title="Recent mints"
          rows={a.recent}
          right={(r) => `${r.airdrop ? 'Airdrop · ' : ''}${ago(r.at)}`}
          empty="No mints yet."
        />
        <WalletList title="Top minters" rows={a.topMinters} right={(r) => `${r.mints} mints`} empty="No mints yet." />
        {referrals ? (
          <WalletList
            title="Top referrers"
            rows={a.topReferrers}
            right={(r) => `${r.mints} mints`}
            empty="No referral mints yet."
          />
        ) : null}
      </Card>
      {t ? (
        <Card style={{ gap: 10 }}>
          <T w="bold" style={{ fontSize: 17 }}>
            Traits
          </T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {a.traits.map((x, i) => (
              <Pressable
                key={x.trait}
                onPress={() => setTrait(i)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: 999,
                  borderWidth: 2,
                  borderColor: i === trait ? C.ink : C.border,
                  backgroundColor: i === trait ? C.pinkSoft : C.surface,
                }}
              >
                <T w={i === trait ? 'bold' : 'medium'} style={{ fontSize: 13 }}>
                  {x.trait}
                </T>
              </Pressable>
            ))}
          </View>
          {t.values.map((v) => (
            <View key={v.value} style={{ gap: 3 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <T style={{ flex: 1 }} numberOfLines={1}>
                  {v.value}
                </T>
                <Muted>
                  {v.pct}% · {v.count.toLocaleString('en-US')} NFTs
                </Muted>
              </View>
              <View style={{ height: 8, borderRadius: 4, backgroundColor: C.border, overflow: 'hidden' }}>
                <View
                  style={{
                    width: `${Math.max(3, Math.min(100, (v.pct / maxPct) * 100))}%`,
                    height: '100%',
                    backgroundColor: C.lilac,
                  }}
                />
              </View>
            </View>
          ))}
        </Card>
      ) : null}
    </View>
  )
}
