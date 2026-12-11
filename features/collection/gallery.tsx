import { useState } from 'react'
import { View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useNeedSignIn } from '@/lib/need'
import { Button, Card, ErrorBox, Loading, Muted, T } from '@/components/ui'
import type { TraitGroup } from '@/features/tx'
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

// "The collection": every NFT with rarity rank, search, trait filter, minted / not yet, sort and pages.
// "Pick your NFT" (collections where buyers pick): the ones left to mint; tap one to mint it, or mint several.

export type Item = { idx: number; name: string; image: string | null; rank: number | null; asset?: string | null }
type ItemsPage = {
  items: Item[]
  traits: TraitGroup[]
  rarity: boolean
  minted?: number
  total: number
  page: number
  pages: number
}

const LIMIT = 24

export function CollectionGallery({ c }: { c: { slug: string } }) {
  const [page, setPage] = useState(1)
  const [sort, setSort] = useState('idx')
  const [status, setStatus] = useState<'all' | 'available' | 'minted'>('all')
  const [traits, setTraits] = useState<Traits>({})
  const [q, setQ] = useState('')
  const r = useQuery({
    queryKey: ['items', c.slug, page, sort, status, traits, q],
    placeholderData: (prev) => prev,
    queryFn: () =>
      api<ItemsPage>(
        `/api/c/${encodeURIComponent(c.slug)}/items?all=1&page=${page}&limit=${LIMIT}&sort=${sort}&status=${status}${traitQuery(traits)}${q ? `&q=${encodeURIComponent(q)}` : ''}`,
        { auth: false },
      ),
  })
  const d = r.data
  const filtered = Object.keys(traits).length > 0 || status !== 'all' || Boolean(q)
  const reset =
    <V,>(set: (v: V) => void) =>
    (v: V) => (set(v), setPage(1))
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ gap: 2 }}>
        <T w="bold" style={{ fontSize: 20 }}>
          The collection
        </T>
        {d ? (
          <Muted>
            {filtered ? `${d.total.toLocaleString('en-US')} match` : `${d.total.toLocaleString('en-US')} NFTs`}
            {d.minted ? ` · ${d.minted.toLocaleString('en-US')} minted` : ''}
          </Muted>
        ) : null}
      </View>
      <MiniSearch value={q} onChange={reset(setQ)} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {d ? <FilterButton traits={d.traits ?? []} picked={traits} onChange={reset(setTraits)} /> : null}
        <Dropdown
          title="Show"
          value={status}
          options={[
            ['all', 'All'],
            ['available', 'Not minted yet'],
            ['minted', 'Minted'],
          ]}
          onChange={reset(setStatus)}
        />
        <Dropdown
          title="Sort"
          value={sort}
          options={[
            ['idx', 'In order'] as [string, string],
            ...(d?.rarity
              ? ([
                  ['rarity', 'Rarest first'],
                  ['rarity-desc', 'Most common first'],
                ] as [string, string][])
              : []),
          ]}
          onChange={reset(setSort)}
        />
      </View>
      <ActiveFilters picked={traits} onChange={reset(setTraits)} />
      {r.error ? (
        <ErrorBox message={(r.error as Error).message} onRetry={() => r.refetch()} />
      ) : !d ? (
        <Loading label="Loading the collection" />
      ) : d.items.length ? (
        <Tiles>
          {d.items.map((it) => (
            <Tile
              key={it.idx}
              image={it.image}
              name={it.name}
              rank={it.rank}
              badge={it.asset ? 'Minted' : undefined}
              asset={it.asset}
            />
          ))}
        </Tiles>
      ) : (
        <Muted>{q ? `Nothing matches “${q}”.` : 'Nothing matches those filters.'}</Muted>
      )}
      {d ? <Pager page={d.page} pages={d.pages} onPage={setPage} /> : null}
    </Card>
  )
}

export function PickGrid({
  c,
  picked,
  onPick,
  refCode,
  onMinted,
}: {
  c: { id: string; slug: string; name: string; suspended: boolean; phases: { idx: number; state: string }[] }
  picked: Item | null
  onPick: (it: Item | null) => void
  refCode?: string | null
  onMinted: () => void
}) {
  const need = useNeedSignIn()
  const [page, setPage] = useState(1)
  const [sort, setSort] = useState('idx')
  const [traits, setTraits] = useState<Traits>({})
  const [q, setQ] = useState('')
  const [sweep, setSweep] = useState(false)
  const [job, setJob] = useState<BatchJob | null>(null)
  const live = c.phases.find((p) => p.state === 'live')
  const r = useQuery({
    queryKey: ['pick-items', c.slug, page, sort, traits, q],
    placeholderData: (prev) => prev,
    queryFn: () =>
      api<ItemsPage>(
        `/api/c/${encodeURIComponent(c.slug)}/items?page=${page}&limit=${LIMIT}&sort=${sort}${traitQuery(traits)}${q ? `&q=${encodeURIComponent(q)}` : ''}`,
        { auth: false },
      ),
  })
  const d = r.data
  const reset =
    <V,>(set: (v: V) => void) =>
    (v: V) => (set(v), setPage(1))
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <T w="bold" style={{ fontSize: 20 }}>
            Pick your NFT
          </T>
          {d ? (
            <Muted>
              {d.total.toLocaleString('en-US')} {Object.keys(traits).length || q ? 'match' : 'left to mint'}
            </Muted>
          ) : null}
        </View>
        {live && !c.suspended ? <Button small title="Mint several" onPress={() => need(() => setSweep(true))} /> : null}
      </View>
      <Muted>Tap one to mint it in the Mint box, or mint a random one there.</Muted>
      <MiniSearch value={q} onChange={reset(setQ)} placeholder="Search NFTs left to mint" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {d ? <FilterButton traits={d.traits ?? []} picked={traits} onChange={reset(setTraits)} /> : null}
        <Dropdown
          title="Sort"
          value={sort}
          options={[
            ['idx', 'In order'] as [string, string],
            ...(d?.rarity
              ? ([
                  ['rarity', 'Rarest first'],
                  ['rarity-desc', 'Most common first'],
                ] as [string, string][])
              : []),
          ]}
          onChange={reset(setSort)}
        />
      </View>
      <ActiveFilters picked={traits} onChange={reset(setTraits)} />
      {r.error ? (
        <ErrorBox message={(r.error as Error).message} onRetry={() => r.refetch()} />
      ) : !d ? (
        <Loading label="Loading the NFTs" />
      ) : d.items.length ? (
        <Tiles>
          {d.items.map((it) => (
            <Tile
              key={it.idx}
              image={it.image}
              name={it.name}
              rank={it.rank}
              selected={picked?.idx === it.idx}
              onPress={() => onPick(picked?.idx === it.idx ? null : it)}
            />
          ))}
        </Tiles>
      ) : (
        <Muted>{q ? `No unminted NFTs match “${q}”.` : 'No unminted NFTs match those traits.'}</Muted>
      )}
      {d ? <Pager page={d.page} pages={d.pages} onPage={setPage} /> : null}
      {sweep ? (
        <SweepSheet
          c={c}
          source="mint"
          phase={live?.idx}
          refCode={refCode}
          traits={d?.traits ?? []}
          initial={traits}
          onClose={() => setSweep(false)}
          onStart={(j) => {
            setSweep(false)
            setJob(j)
          }}
        />
      ) : null}
      {job ? (
        <BatchSheet
          job={job}
          onClose={(changed) => {
            setJob(null)
            if (changed) {
              void r.refetch()
              onMinted()
            }
          }}
        />
      ) : null}
    </Card>
  )
}
