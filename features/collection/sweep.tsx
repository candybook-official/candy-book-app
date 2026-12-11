import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { api } from '@/lib/api'
import { usd } from '@/lib/format'
import { Button, Card, Muted, T } from '@/components/ui'
import { Field, Segmented, Sheet } from '@/components/kit'
import type { TraitGroup } from '@/features/tx'
import { batchJobs, type BatchJob } from '@/features/batch'
import { FilterButton, ActiveFilters, type Traits } from '@/features/collection/shared'
import { formatError } from '@/utils/format-error'

// The sweep dialog: buy several at once from the holders' listings, the pool, or mint several (collections
// where buyers pick). Shows what it would get before anything is signed.

type Source = 'listings' | 'pool' | 'mint'
type Preview = { matches: number; count: number; totalUsd: number; phase?: number }

const SORTS: Record<Source, [string, string][]> = {
  listings: [
    ['price', 'Cheapest'],
    ['rarity', 'Rarest'],
  ],
  pool: [
    ['old', 'Oldest'],
    ['new', 'Newest'],
    ['rarity', 'Rarest'],
  ],
  mint: [
    ['random', 'Random'],
    ['rarity', 'Rarest'],
    ['idx', 'In order'],
  ],
}

export function SweepSheet({
  c,
  source,
  traits,
  initial,
  phase,
  refCode,
  onClose,
  onStart,
}: {
  c: { id: string; name: string }
  source: Source
  traits: TraitGroup[]
  initial: Traits
  phase?: number
  refCode?: string | null
  onClose: () => void
  onStart: (job: BatchJob) => void
}) {
  const [count, setCount] = useState('3')
  const [over, setOver] = useState(false)
  const [maxUsd, setMaxUsd] = useState('')
  const [sort, setSort] = useState(SORTS[source][0][0])
  const [picked, setPicked] = useState<Traits>(initial)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [error, setError] = useState('')
  const n = Math.max(1, Number(count) || 1)
  const key = JSON.stringify({
    count: n,
    sort,
    traits: picked,
    maxUsd: source === 'listings' && maxUsd ? Number(maxUsd) : null,
    phase: source === 'mint' ? phase : undefined,
  })

  useEffect(() => {
    let live = true
    const t = setTimeout(() => {
      api<Preview>('/api/market/sweep-preview', { body: { source, collectionId: c.id, ...JSON.parse(key) } })
        .then((d) => {
          if (!live) return
          setError('')
          setPreview(d)
          const most = Math.max(1, d.matches)
          if (n > most) {
            setCount(String(most))
            setOver(true)
          }
        })
        .catch((e) => live && setError(formatError(e)))
    }, 300)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [key, source, c.id, n])

  const start = () => {
    if (!preview?.count) return
    const o = { count: preview.count, sort, traits: picked }
    onStart(
      source === 'mint'
        ? batchJobs.mintSweep(c, { ...o, phase: preview.phase ?? phase ?? 0, ref: refCode })
        : source === 'pool'
          ? batchJobs.poolSweep(c, o)
          : batchJobs.sweep(c, { ...o, maxUsd: maxUsd ? Number(maxUsd) : null }),
    )
  }
  return (
    <Sheet
      title={source === 'mint' ? 'Mint several' : source === 'pool' ? 'Sweep the pool' : 'Sweep listings'}
      onClose={onClose}
    >
      <Field
        label="How many"
        value={count}
        onChangeText={(v) => {
          setOver(false)
          setCount(v.replace(/\D/g, '').slice(0, 7))
        }}
        keyboardType="number-pad"
        note={over ? "That's the most there are right now." : undefined}
      />
      {source === 'listings' ? (
        <Field
          label="Up to this price each (optional)"
          prefix="$"
          value={maxUsd}
          onChangeText={(v) => setMaxUsd(v.replace(/[^0-9.]/g, '').slice(0, 10))}
          placeholder="Any price"
          keyboardType="decimal-pad"
        />
      ) : null}
      <T w="semibold">Which ones first</T>
      <Segmented options={SORTS[source]} value={sort} onChange={setSort} />
      {traits.length ? (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row' }}>
            <FilterButton traits={traits} picked={picked} onChange={setPicked} />
          </View>
          <ActiveFilters picked={picked} onChange={setPicked} />
        </View>
      ) : null}
      <Card style={{ gap: 4 }}>
        {error ? (
          <T>{error}</T>
        ) : !preview ? (
          <Muted>Checking…</Muted>
        ) : preview.count ? (
          <T>
            {preview.matches.toLocaleString('en-US')} match · {source === 'mint' ? 'mints' : 'buys'}{' '}
            <T w="bold">{preview.count}</T> for about <T w="bold">{usd(preview.totalUsd)}</T> plus the fee
          </T>
        ) : (
          <T>Nothing matches right now.</T>
        )}
      </Card>
      <Button
        title={preview?.count ? `${source === 'mint' ? 'Mint' : 'Sweep'} ${preview.count}` : 'Sweep'}
        disabled={!preview?.count}
        onPress={start}
      />
      <Muted>Your wallet asks you to approve them together, in groups, one prompt per group.</Muted>
    </Sheet>
  )
}
