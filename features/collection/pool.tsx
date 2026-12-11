import { useState } from 'react'
import { View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useNeedSignIn } from '@/lib/need'
import { usd } from '@/lib/format'
import { Button, Card, Muted, T } from '@/components/ui'
import { Stats } from '@/components/kit'
import { TxSheet, type Job, type TraitGroup } from '@/features/tx'
import { jobs } from '@/features/jobs'
import { BatchSheet, type BatchJob } from '@/features/batch'
import { SweepSheet } from '@/features/collection/sweep'
import {
  ActiveFilters,
  Dropdown,
  FilterButton,
  MiniSearch,
  Pager,
  Tile,
  Tiles,
  traitQuery,
  type Traits,
} from '@/features/collection/shared'

// The Candybook pool of a bonding-curve collection: its prices, and the NFTs it sells (search, filter, sort,
// pages, buy one, sweep).

export type PoolInfo = {
  buyUsd: number
  sellNetUsd: number
  reserveUsd: number
  poolItems: number
  circulating: number
}
type PoolPage = {
  pool: PoolInfo
  all: number
  items: { asset: string; name: string | null; image: string | null; rank: number | null; busy: boolean }[]
  traits: TraitGroup[]
  rarity: boolean
  total: number
  page: number
  pages: number
}

export function PoolStats({ pool }: { pool: PoolInfo }) {
  return (
    <Card style={{ gap: 10 }}>
      <T w="bold" style={{ fontSize: 20 }}>
        The pool
      </T>
      <Stats
        items={[
          ['Buy now', usd(pool.buyUsd)],
          ['Sell back now', pool.circulating ? usd(pool.sellNetUsd) : '—'],
          ['Pool balance', pool.reserveUsd ? usd(pool.reserveUsd) : '$0'],
          ['NFTs for sale', pool.poolItems.toLocaleString('en-US')],
        ]}
      />
    </Card>
  )
}

export function PoolMarket({
  c,
  onTraded,
}: {
  c: { id: string; slug: string; name: string; suspended: boolean }
  onTraded: () => void
}) {
  const need = useNeedSignIn()
  const [page, setPage] = useState(1)
  const [sort, setSort] = useState('new')
  const [traits, setTraits] = useState<Traits>({})
  const [q, setQ] = useState('')
  const [job, setJob] = useState<Job | null>(null)
  const [batch, setBatch] = useState<BatchJob | null>(null)
  const [sweep, setSweep] = useState(false)
  const r = useQuery({
    queryKey: ['pool-items', c.slug, page, sort, traits, q],
    placeholderData: (prev) => prev,
    queryFn: () =>
      api<PoolPage>(
        `/api/c/${encodeURIComponent(c.slug)}/pool?page=${page}&limit=12&sort=${sort}${traitQuery(traits)}${q ? `&q=${encodeURIComponent(q)}` : ''}`,
        { auth: false },
      ),
  })
  const d = r.data
  if (!d || !d.all) return null
  const reset =
    <V,>(set: (v: V) => void) =>
    (v: V) => (set(v), setPage(1))
  const after = (changed: boolean) => {
    setJob(null)
    setBatch(null)
    if (changed) {
      void r.refetch()
      onTraded()
    }
  }
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <T w="bold" style={{ fontSize: 20 }}>
            Buy from the pool
          </T>
          <Muted>
            {d.all.toLocaleString('en-US')} for sale · {usd(d.pool.buyUsd)} each now
          </Muted>
        </View>
        {!c.suspended ? <Button small title="Sweep" onPress={() => need(() => setSweep(true))} /> : null}
      </View>
      <MiniSearch value={q} onChange={reset(setQ)} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <FilterButton traits={d.traits ?? []} picked={traits} onChange={reset(setTraits)} />
        <Dropdown
          title="Sort"
          value={sort}
          options={[
            ['new', 'Newest in the pool'] as [string, string],
            ['old', 'Oldest in the pool'],
            ...(d.rarity ? ([['rarity', 'Rarest first']] as [string, string][]) : []),
          ]}
          onChange={reset(setSort)}
        />
      </View>
      <ActiveFilters picked={traits} onChange={reset(setTraits)} />
      {d.items.length ? (
        <Tiles>
          {d.items.map((it) => (
            <Tile key={it.asset} image={it.image} name={it.name} rank={it.rank} asset={it.asset}>
              <Button
                small
                title={it.busy ? 'Being bought…' : `Buy ${usd(d.pool.buyUsd)}`}
                disabled={it.busy}
                onPress={() => need(() => setJob(jobs.poolBuy(c.id, it.asset, it.name)))}
              />
            </Tile>
          ))}
        </Tiles>
      ) : (
        <Muted>{q ? `No pool NFTs match “${q}”.` : 'No pool NFTs match those traits.'}</Muted>
      )}
      <Pager page={d.page} pages={d.pages} onPage={setPage} />
      {sweep ? (
        <SweepSheet
          c={c}
          source="pool"
          traits={d.traits ?? []}
          initial={traits}
          onClose={() => setSweep(false)}
          onStart={(j) => {
            setSweep(false)
            setBatch(j)
          }}
        />
      ) : null}
      {job ? <TxSheet job={job} onClose={after} /> : null}
      {batch ? <BatchSheet job={batch} onClose={after} /> : null}
    </Card>
  )
}
