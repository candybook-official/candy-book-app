import { useMemo, useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import * as Haptics from 'expo-haptics'
import { api } from '@/lib/api'
import { useSession, WalletCancelled } from '@/lib/session'
import { img, usd } from '@/lib/format'
import type { Collection, Elig, Pool, Prepared } from '@/lib/types'
import { Button, Card, Muted, Pill, T } from '@/components/ui'
import { PHASE } from '@/features/collections'
import { C, F } from '@/constants/theme'
import { AppConfig } from '@/constants/app-config'
import { formatError } from '@/utils/format-error'

/*
 * Minting, signed in the phone's wallet. Any number at once: the server prepares them in groups of 25
 * and the wallet approves each group in one prompt (the same as the website). Short on $CANDYBOOK? We
 * buy the difference with SOL first (one more approval), then carry on.
 */

const GROUP = 25
type Batch = { batch: Prepared[]; skipped: string[] } | { needTopUp: { cents: number } } | Prepared
type Picked = { idx: number; name: string; image: string | null }
type Minted = { name?: string; image?: string | null; asset?: string }
type Run = { done: number; failed: number; total: number; minted: Minted[]; notes: string[]; step: string }

export function MintPanel({
  c,
  pool,
  picked = null,
  onUnpick,
  refCode,
  onMinted,
}: {
  c: Collection
  pool: Pool
  /** Collections where buyers pick: the NFT picked in the grid (minted on its own). */
  picked?: Picked | null
  onUnpick?: () => void
  refCode?: string | null
  onMinted?: () => void
}) {
  const { user, signMany } = useSession()
  const qc = useQueryClient()
  const live = c.phases.filter((p) => p.state === 'live')
  const [phaseIdx, setPhaseIdx] = useState<number | null>(live[0]?.idx ?? null)
  const [qty, setQty] = useState('1')
  const [over, setOver] = useState(false)
  const [run, setRun] = useState<Run | null>(null)
  const [busy, setBusy] = useState(false)
  const [topUp, setTopUp] = useState<{ cents: number; left: number } | null>(null)
  const [error, setError] = useState('')

  const elig = useQuery({
    queryKey: ['elig', c.id, user?.wallet],
    enabled: Boolean(user?.wallet && c.status === 'LIVE'),
    queryFn: () => api<{ phases: Elig[] }>(`/api/mint/eligibility?collectionId=${c.id}`),
  })
  const mine = useMemo(() => new Map((elig.data?.phases ?? []).map((e) => [e.idx, e])), [elig.data])
  const phase = c.phases.find((p) => p.idx === phaseIdx) ?? live[0]
  const e = phase ? mine.get(phase.idx) : undefined
  const left = Math.max(0, c.supply - c.minted)
  const most = Math.max(1, Math.min(left, e?.limit ? Math.max(1, e.limit - e.minted) : Infinity))
  const n = Math.max(1, Math.min(most, Number(qty) || 1))
  const stepUsd = pool ? (pool.startUsd * pool.stepPct) / 100 : 0
  const estimate = pool ? n * pool.buyUsd + stepUsd * ((n * (n - 1)) / 2) : n * (phase?.priceUsd ?? 0)

  const setCount = (v: string) => {
    const digits = v.replace(/\D/g, '').slice(0, 6)
    const num = Number(digits)
    // More than can be minted: show the most there is (without saying the number) and a note.
    if (num > most) {
      setQty(String(most))
      setOver(true)
    } else {
      setQty(digits)
      setOver(false)
    }
  }
  const step = (d: number) => setCount(String(Math.max(1, n + d)))

  const release = (ids: string[]) => api('/api/holds/release', { body: { ids } }).catch(() => undefined)

  /** Mints `count` (more groups while some are left), signing each group in one prompt. */
  async function mint(count: number, startedFrom?: Run) {
    setError('')
    if (!user?.wallet) {
      router.push('/sign-in')
      return
    }
    setBusy(true)
    let r: Run = startedFrom ?? {
      done: 0,
      failed: 0,
      total: count,
      minted: [],
      notes: [],
      step: 'Getting your mint ready',
    }
    const show = (patch: Partial<Run>) => {
      r = { ...r, ...patch }
      setRun(r)
    }
    show({})
    try {
      let remaining = count
      while (remaining > 0) {
        show({ step: 'Getting your mint ready' })
        const got = await api<Batch>('/api/mint/prepare', {
          body: picked
            ? { collectionId: c.id, phase: phase!.idx, ref: refCode || undefined, item: picked.idx }
            : {
                collectionId: c.id,
                phase: phase!.idx,
                ref: refCode || undefined,
                random: { count: Math.min(GROUP, remaining) },
              },
        })
        // One picked NFT comes back on its own; a group comes back as a batch.
        const chunk = 'transaction' in got ? { batch: [got], skipped: [] as string[] } : got
        if ('needTopUp' in chunk) {
          setTopUp({ cents: chunk.needTopUp.cents, left: remaining })
          show({ step: '' })
          return
        }
        if (chunk.skipped?.length) show({ notes: [...r.notes, ...chunk.skipped] })
        if (!chunk.batch.length) break
        show({
          step:
            chunk.batch.length > 1
              ? `Approve ${chunk.batch.length} mints in your wallet (one prompt)`
              : 'Approve the mint in your wallet',
        })
        let signed: string[]
        try {
          signed = await signMany(chunk.batch.map((t) => t.transaction))
        } catch (err) {
          // Nothing in this group was signed: hand back what it held.
          release(chunk.batch.map((t) => t.id))
          throw err
        }
        for (let i = 0; i < chunk.batch.length; i++) {
          show({ step: `Minting ${r.done + r.failed + 1} of ${r.total}` })
          try {
            const out = await api<{ signature: string; asset?: string; nft?: Minted }>('/api/mint/submit', {
              body: { id: chunk.batch[i].id, signed: signed[i] },
            })
            show({
              done: r.done + 1,
              minted: out.nft
                ? [...r.minted, { name: out.nft.name, image: out.nft.image, asset: out.asset }]
                : r.minted,
            })
          } catch (err) {
            show({ failed: r.failed + 1, notes: [...r.notes, formatError(err)] })
          }
        }
        remaining -= chunk.batch.length
        if (chunk.skipped?.some((m) => /limit|sold out|ended|paused/i.test(m))) break
      }
      show({ step: '' })
      if (r.done) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined)
    } catch (err) {
      show({ step: '' })
      setError(err instanceof WalletCancelled ? err.message : formatError(err))
    } finally {
      setBusy(false)
      qc.invalidateQueries({ queryKey: ['collection', c.slug] })
      qc.invalidateQueries({ queryKey: ['explore'] })
      qc.invalidateQueries({ queryKey: ['my-nfts'] })
      qc.invalidateQueries({ queryKey: ['pick-items', c.slug] })
      qc.invalidateQueries({ queryKey: ['items', c.slug] })
      qc.invalidateQueries({ queryKey: ['minted', c.slug] })
      elig.refetch()
      if (r.done) onMinted?.()
    }
  }

  /** Buys the $CANDYBOOK that's missing with SOL (one approval), then carries on minting. */
  async function buyThenMint() {
    if (!topUp) return
    setError('')
    setBusy(true)
    try {
      const buy = await api<{ id: string; transaction: string }>('/api/wallet/prepare', {
        body: { action: 'buy', cents: topUp.cents },
      })
      const [signed] = await signMany([buy.transaction])
      await api('/api/wallet/submit', { body: { id: buy.id, signed } })
      const left = topUp.left
      setTopUp(null)
      setBusy(false)
      await mint(left, run ?? undefined)
    } catch (err) {
      setBusy(false)
      setError(err instanceof WalletCancelled ? err.message : formatError(err))
    }
  }

  if (c.external) return null
  if (c.suspended) {
    return (
      <Card tint={C.pinkSoft}>
        <T w="semibold">Minting is paused.</T>
        {c.suspendedReason ? <Muted>{c.suspendedReason}</Muted> : null}
      </Card>
    )
  }
  const soldOut = c.minted >= c.supply
  const finished = run && !busy && !run.step && !topUp

  return (
    <Card style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T w="bold" style={{ fontSize: 20 }}>
          Mint
        </T>
        {pool && !soldOut ? (
          <Muted>
            Price now <T w="bold">{usd(pool.buyUsd)}</T>
          </Muted>
        ) : null}
      </View>

      {soldOut ? (
        <T w="semibold">Sold out 🍬</T>
      ) : c.phase === 'ended' ? (
        <T w="semibold">This mint has ended.</T>
      ) : (
        <>
          {c.phases.map((p) => {
            const pe = mine.get(p.idx)
            const on = p.idx === phase?.idx
            const pick = p.state === 'live' && live.length > 1
            return (
              <Pressable
                key={p.idx}
                disabled={!pick || busy}
                onPress={() => setPhaseIdx(p.idx)}
                accessibilityRole={pick ? 'radio' : undefined}
                accessibilityState={pick ? { selected: on } : undefined}
                style={{
                  gap: 4,
                  padding: 12,
                  borderRadius: 16,
                  borderWidth: 2,
                  borderColor: on && p.state === 'live' ? C.ink : C.border,
                  backgroundColor: on && p.state === 'live' ? C.pinkSoft : C.surface,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <T w="semibold" style={{ flexShrink: 1 }}>
                    {p.name}
                  </T>
                  <Pill tint={PHASE[p.state]?.tint}>{PHASE[p.state]?.label ?? p.state}</Pill>
                </View>
                <Muted>
                  {pool ? 'Price rises with each mint' : p.priceUsd ? usd(p.priceUsd) : 'Free'}
                  {p.state === 'upcoming' && p.startAt ? ` · starts ${new Date(p.startAt).toLocaleString()}` : ''}
                  {pe?.limit ? ` · you minted ${pe.minted} of ${pe.limit}` : ''}
                </Muted>
                {p.state === 'live' && pe && !pe.ok && pe.reason ? (
                  <T style={{ color: C.down, fontSize: 13 }}>{pe.reason}</T>
                ) : null}
              </Pressable>
            )
          })}

          {phase && phase.state === 'live' ? (
            topUp ? (
              <View style={{ gap: 10 }}>
                <T>
                  You need a little more ${AppConfig.tokenSymbol}. We&apos;ll buy about {usd(topUp.cents / 100)} with
                  SOL from your wallet first, then carry on minting.
                </T>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Button
                    kind="ghost"
                    title="Cancel"
                    style={{ flex: 1 }}
                    onPress={() => (setTopUp(null), setRun(null))}
                    disabled={busy}
                  />
                  <Button
                    title={`Buy $${AppConfig.tokenSymbol}`}
                    style={{ flex: 1.4 }}
                    onPress={buyThenMint}
                    disabled={busy}
                  />
                </View>
              </View>
            ) : picked ? (
              <View style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Image
                    source={img(picked.image) ? { uri: img(picked.image) } : undefined}
                    style={{
                      width: 64,
                      height: 64,
                      borderRadius: 14,
                      borderWidth: 2,
                      borderColor: C.ink,
                      backgroundColor: C.pinkSoft,
                    }}
                    contentFit="cover"
                  />
                  <View style={{ flex: 1 }}>
                    <Muted>You picked</Muted>
                    <T w="bold" numberOfLines={1}>
                      {picked.name}
                    </T>
                  </View>
                  <Button kind="ghost" small title="Unpick" onPress={() => onUnpick?.()} disabled={busy} />
                </View>
                <Button
                  title={
                    busy
                      ? 'Working…'
                      : `Mint ${picked.name}${pool ? ` · about ${usd(pool.buyUsd)}` : phase.priceUsd ? ` · ${usd(phase.priceUsd)}` : ' · free'}`
                  }
                  disabled={busy || Boolean(e && !e.ok)}
                  onPress={() => mint(1)}
                />
              </View>
            ) : (
              <>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Stepper label="−" onPress={() => step(-1)} disabled={busy || n <= 1} />
                  <TextInput
                    value={qty}
                    onChangeText={setCount}
                    onBlur={() => setQty(String(n))}
                    keyboardType="number-pad"
                    editable={!busy}
                    accessibilityLabel="How many to mint"
                    style={{
                      flex: 1,
                      minWidth: 0,
                      height: 52,
                      borderRadius: 999,
                      borderWidth: 2.5,
                      borderColor: C.ink,
                      textAlign: 'center',
                      fontFamily: F.bold,
                      fontSize: 20,
                      color: C.ink,
                      backgroundColor: C.surface,
                    }}
                  />
                  <Stepper label="+" onPress={() => step(1)} disabled={busy || n >= most} />
                </View>
                {over ? <Muted>That&apos;s as many as you can mint right now.</Muted> : null}
                <Button
                  title={
                    busy
                      ? 'Working…'
                      : `Mint ${n > 1 ? `${n} · ` : '· '}${estimate ? `about ${usd(estimate)}` : 'free'}`
                  }
                  disabled={busy || Boolean(e && !e.ok)}
                  onPress={() => mint(n)}
                />
                <Muted style={{ fontSize: 12 }}>
                  {user?.wallet ? '' : 'You sign in first (free). '}
                  Paid in ${AppConfig.tokenSymbol}, plus the platform fee.{' '}
                  {n > GROUP ? `Your wallet asks once for every ${GROUP}.` : 'Your wallet asks once.'} It shows the
                  exact amount before you approve.
                  {c.mintMode === 'pick' ? ' A random one from those left, or pick one in the grid.' : ''}
                </Muted>
              </>
            )
          ) : (
            <Muted>Minting opens soon.</Muted>
          )}
        </>
      )}

      {run && (busy || run.step || run.done || run.failed || run.notes.length) ? (
        <Card tint={finished ? (run.done ? C.mintSoft : C.pinkSoft) : C.lilacSoft} style={{ gap: 10 }}>
          {run.step ? <T w="semibold">{run.step}</T> : null}
          {finished ? (
            <T w="bold">
              {run.done
                ? `Minted ${run.done}! ${run.done === 1 ? "It's" : "They're"} in your wallet. 🍬`
                : 'Nothing was minted.'}
            </T>
          ) : null}
          {run.minted.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {run.minted.slice(0, 12).map((m, i) => (
                <Image
                  key={i}
                  source={img(m.image) ? { uri: img(m.image) } : undefined}
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: 12,
                    borderWidth: 2,
                    borderColor: C.ink,
                    backgroundColor: C.pinkSoft,
                  }}
                  contentFit="cover"
                />
              ))}
            </View>
          ) : null}
          {run.failed ? <Muted>{run.failed} didn&apos;t go through. Nothing was charged for those.</Muted> : null}
          {[...new Set(run.notes)].slice(0, 3).map((m) => (
            <Muted key={m}>{m}</Muted>
          ))}
        </Card>
      ) : null}
      {error ? (
        <Card tint={C.pinkSoft}>
          <T w="semibold">{error}</T>
        </Card>
      ) : null}
    </Card>
  )
}

function Stepper({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label === '+' ? 'One more' : 'One less'}
      disabled={disabled}
      onPress={() => {
        Haptics.selectionAsync().catch(() => undefined)
        onPress()
      }}
      style={({ pressed }) => ({
        width: 52,
        height: 52,
        borderRadius: 26,
        borderWidth: 2.5,
        borderBottomWidth: pressed ? 2.5 : 4.5,
        borderColor: C.ink,
        backgroundColor: C.lilacSoft,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.45 : 1,
      })}
    >
      <T w="bold" style={{ fontSize: 24, lineHeight: 28 }}>
        {label}
      </T>
    </Pressable>
  )
}
