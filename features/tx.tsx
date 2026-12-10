import { useEffect, useRef, useState } from 'react'
import { Linking, Pressable, View } from 'react-native'
import { Image } from 'expo-image'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import * as Haptics from 'expo-haptics'
import { api } from '@/lib/api'
import { useSession, WalletCancelled } from '@/lib/session'
import { img, usd } from '@/lib/format'
import type { Nft } from '@/lib/types'
import { Button, Card, Loading, Muted, T } from '@/components/ui'
import { Field, Segmented, Sheet } from '@/components/kit'
import { C } from '@/constants/theme'
import { AppConfig } from '@/constants/app-config'
import { formatError } from '@/utils/format-error'

/*
 * One transaction (or a group) in a sheet: ask what's needed (a price, days, how many, which NFT),
 * show the server's summary, sign in the wallet, send, done. Short on $CANDYBOOK? Buy it with SOL first.
 * Anything prepared but never signed is handed back (its hold released).
 */

export type TraitGroup = { trait: string; values: { value: string; total?: number }[] }
export type Job = {
  title: string
  body: Record<string, unknown>
  prepareUrl?: string
  submitUrl?: string
  ask?: {
    label: string
    note?: string
    initial?: string
    offer?: boolean
    quantityMax?: number
    traits?: TraitGroup[] | null
    auction?: boolean
    cta?: string
  }
  /** Accepting a collection offer: pick which of your NFTs (only ones with the offer's traits). */
  pick?: { collectionAddress: string; traits?: Record<string, string[]> | null }
  actionLabel: string
  doneText: string
  /** Called with the server's answer once it went through (e.g. a new raffle's id). */
  onResult?: (result: any) => void
}

type One = { id: string; transaction: string; summary?: string }
type Prepared = One | { batch: One[]; skipped?: string[] } | { needTopUp: { cents: number } }

const DAYS: [number, string][] = [
  [1, '1 day'],
  [7, '7 days'],
  [30, '30 days'],
]
const HOURS: [number, string][] = [
  [1, '1h'],
  [6, '6h'],
  [12, '12h'],
  [24, '1 day'],
  [72, '3 days'],
  [168, '7 days'],
]

export function TxSheet({ job, onClose }: { job: Job; onClose: (done: boolean) => void }) {
  const { signMany } = useSession()
  const qc = useQueryClient()
  const prepareUrl = job.prepareUrl ?? '/api/market/prepare'
  const submitUrl = job.submitUrl ?? '/api/market/submit'
  const needsInput = Boolean(job.ask || job.pick)
  const [stage, setStage] = useState<'input' | 'review' | 'topup' | 'done'>(needsInput ? 'input' : 'review')
  const [price, setPrice] = useState(job.ask?.initial ?? '')
  const [days, setDays] = useState(7)
  const [hours, setHours] = useState(24)
  const [qty, setQty] = useState('1')
  const [qtyOver, setQtyOver] = useState(false)
  const [traits, setTraits] = useState<Record<string, string[]>>({})
  const [asset, setAsset] = useState<string | null>(null)
  const [prepared, setPrepared] = useState<One[] | null>(null)
  const [skipped, setSkipped] = useState<string[]>([])
  const [topUp, setTopUp] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ signature?: string; nft?: { name?: string; image?: string } } | null>(null)
  const unsigned = useRef<string[]>([])
  const started = useRef(false)

  const release = (ids: string[]) => ids.length && api('/api/holds/release', { body: { ids } }).catch(() => undefined)
  useEffect(() => () => void release(unsigned.current), [])

  const bodyNow = () => ({
    ...job.body,
    ...(job.ask ? { usd: price } : {}),
    ...(job.ask?.offer ? { days, quantity: job.ask.quantityMax ? Number(qty) || 1 : 1 } : {}),
    ...(job.ask?.auction ? { hours } : {}),
    ...(job.ask?.traits && Object.keys(traits).length ? { traits } : {}),
    ...(job.pick ? { asset } : {}),
  })

  async function prepare() {
    setBusy(true)
    setError('')
    try {
      const p = await api<Prepared>(prepareUrl, { body: bodyNow() })
      if ('needTopUp' in p) {
        setTopUp(p.needTopUp.cents)
        setStage('topup')
      } else {
        const list = 'batch' in p ? p.batch : [p]
        setSkipped('batch' in p ? (p.skipped ?? []) : [])
        if (!list.length) throw new Error(('batch' in p && p.skipped?.[0]) || 'Nothing to do right now.')
        unsigned.current = list.map((t) => t.id)
        setPrepared(list)
        setStage('review')
      }
    } catch (e) {
      setError(formatError(e))
      if (!needsInput) setStage('input')
    } finally {
      setBusy(false)
    }
  }

  // Nothing to ask: prepare straight away.
  useEffect(() => {
    if (!needsInput && !started.current) {
      started.current = true
      prepare()
    }
  }, [])

  async function confirm() {
    if (!prepared) return
    setBusy(true)
    setError('')
    try {
      let signed: string[]
      try {
        signed = await signMany(prepared.map((t) => t.transaction))
      } catch (e) {
        release(prepared.map((t) => t.id))
        unsigned.current = []
        throw e
      }
      unsigned.current = []
      let last: any = null
      const fails: string[] = []
      for (let i = 0; i < prepared.length; i++) {
        try {
          last = await api(submitUrl, { body: { id: prepared[i].id, signed: signed[i] } })
        } catch (e) {
          fails.push(formatError(e))
        }
      }
      if (!last) throw new Error(fails[0] ?? 'It didn’t go through.')
      setResult(last)
      job.onResult?.(last)
      if (fails.length) setSkipped((s) => [...s, ...fails])
      setStage('done')
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined)
      qc.invalidateQueries()
    } catch (e) {
      setError(e instanceof WalletCancelled ? e.message : formatError(e))
      setPrepared(null)
      setStage(needsInput ? 'input' : 'review')
    } finally {
      setBusy(false)
    }
  }

  async function buyThenContinue() {
    if (topUp == null) return
    setBusy(true)
    setError('')
    try {
      const buy = await api<One>('/api/wallet/prepare', { body: { action: 'buy', cents: topUp } })
      const [signed] = await signMany([buy.transaction])
      await api('/api/wallet/submit', { body: { id: buy.id, signed } })
      setTopUp(null)
      setBusy(false)
      await prepare()
    } catch (e) {
      setBusy(false)
      setError(e instanceof WalletCancelled ? e.message : formatError(e))
    }
  }

  const close = () => onClose(stage === 'done')
  const ready = job.pick ? Boolean(asset) : !job.ask || Number(price) > 0

  return (
    <Sheet title={job.title} onClose={close}>
      {stage === 'input' ? (
        <>
          {job.ask ? (
            <Field
              label={job.ask.label}
              prefix="$"
              value={price}
              onChangeText={(v) => setPrice(v.replace(/[^0-9.]/g, ''))}
              placeholder="0.00"
              keyboardType="decimal-pad"
              autoFocus
              note={job.ask.note}
            />
          ) : null}
          {job.ask?.offer && job.ask.quantityMax ? (
            <Field
              label="How many"
              value={qty}
              keyboardType="number-pad"
              onChangeText={(v) => {
                const digits = v.replace(/\D/g, '').slice(0, 7)
                const most = job.ask!.quantityMax!
                if (Number(digits) > most) {
                  setQty(String(most))
                  setQtyOver(true)
                } else {
                  setQty(digits)
                  setQtyOver(false)
                }
              }}
              note={
                qtyOver
                  ? "That's as many as this collection has."
                  : 'Each holder who accepts sells you one, until you have this many.'
              }
            />
          ) : null}
          {job.ask?.traits?.length ? <TraitPick groups={job.ask.traits} picked={traits} onChange={setTraits} /> : null}
          {job.ask?.offer ? (
            <View style={{ gap: 6 }}>
              <T w="semibold">Offer lasts</T>
              <Segmented options={DAYS} value={days} onChange={setDays} />
            </View>
          ) : null}
          {job.ask?.auction ? (
            <View style={{ gap: 6 }}>
              <T w="semibold">Auction length</T>
              <Segmented options={HOURS} value={hours} onChange={setHours} />
              <Muted>A bid in the last 5 minutes adds 5 more, so nobody can snipe it.</Muted>
            </View>
          ) : null}
          {job.pick ? (
            <NftPicker
              collectionAddress={job.pick.collectionAddress}
              traits={job.pick.traits ?? null}
              picked={asset}
              onPick={setAsset}
            />
          ) : null}
          {error ? <ErrorText text={error} /> : null}
          <Button
            title={busy ? 'Getting it ready…' : (job.ask?.cta ?? 'Continue')}
            disabled={busy || !ready}
            onPress={prepare}
          />
        </>
      ) : stage === 'topup' ? (
        <>
          <T>
            You need a little more ${AppConfig.tokenSymbol}. We&apos;ll buy about {usd((topUp ?? 0) / 100)} with SOL
            from your wallet first, then carry on.
          </T>
          {error ? <ErrorText text={error} /> : null}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button kind="ghost" title="Cancel" style={{ flex: 1 }} onPress={close} disabled={busy} />
            <Button
              title={`Buy $${AppConfig.tokenSymbol}`}
              style={{ flex: 1.4 }}
              onPress={buyThenContinue}
              disabled={busy}
            />
          </View>
        </>
      ) : stage === 'review' ? (
        !prepared ? (
          error ? (
            <>
              <ErrorText text={error} />
              <Button kind="ghost" title="Close" onPress={close} />
            </>
          ) : (
            <Loading label="Getting it ready" />
          )
        ) : (
          <>
            {prepared.slice(0, 5).map((t) => (
              <Card key={t.id} tint={C.lilacSoft} style={{ padding: 14 }}>
                <T>{t.summary}</T>
              </Card>
            ))}
            {prepared.length > 5 ? <Muted>…and {prepared.length - 5} more.</Muted> : null}
            {skipped.slice(0, 3).map((m) => (
              <Muted key={m}>{m}</Muted>
            ))}
            <Muted>
              Press {job.actionLabel} to approve.{' '}
              {prepared.length > 1
                ? 'Your wallet asks once for all of them.'
                : 'Your wallet shows the exact amount before you approve.'}
            </Muted>
            {error ? <ErrorText text={error} /> : null}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button
                kind="ghost"
                title="Back"
                style={{ flex: 1 }}
                onPress={() => (
                  release(prepared.map((t) => t.id)),
                  (unsigned.current = []),
                  needsInput ? (setPrepared(null), setStage('input')) : close()
                )}
                disabled={busy}
              />
              <Button
                title={busy ? 'Working…' : job.actionLabel}
                style={{ flex: 1.4 }}
                onPress={confirm}
                disabled={busy}
              />
            </View>
          </>
        )
      ) : (
        <View style={{ alignItems: 'center', gap: 12, paddingVertical: 10 }}>
          {result?.nft?.image ? (
            <Image
              source={{ uri: img(result.nft.image) }}
              style={{ width: 140, height: 140, borderRadius: 20, borderWidth: 2.5, borderColor: C.ink }}
            />
          ) : (
            <T style={{ fontSize: 46 }}>🍬</T>
          )}
          <T w="bold" style={{ fontSize: 20, textAlign: 'center' }}>
            {job.doneText}
          </T>
          {skipped.slice(0, 3).map((m) => (
            <Muted key={m}>{m}</Muted>
          ))}
          {result?.signature ? (
            <Pressable onPress={() => Linking.openURL(`https://solscan.io/tx/${result.signature}`)}>
              <T w="semibold" style={{ color: C.pinkDeep, textDecorationLine: 'underline' }}>
                View on Solscan
              </T>
            </Pressable>
          ) : null}
          <Button title="Done" style={{ alignSelf: 'stretch' }} onPress={close} />
        </View>
      )}
    </Sheet>
  )
}

function ErrorText({ text }: { text: string }) {
  return (
    <Card tint={C.pinkSoft} style={{ padding: 12 }}>
      <T w="semibold">{text}</T>
    </Card>
  )
}

/** Optional traits for a collection offer (values of one trait: any of them; different traits: all). */
function TraitPick({
  groups,
  picked,
  onChange,
}: {
  groups: TraitGroup[]
  picked: Record<string, string[]>
  onChange: (t: Record<string, string[]>) => void
}) {
  const [open, setOpen] = useState<string | null>(null)
  const toggle = (t: string, v: string) => {
    const cur = picked[t] ?? []
    const nextVals = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]
    const next = { ...picked }
    if (nextVals.length) next[t] = nextVals
    else delete next[t]
    if (Object.keys(next).length > 5) return
    onChange(next)
  }
  return (
    <View style={{ gap: 8 }}>
      <T w="semibold">Only NFTs with these traits (optional)</T>
      {groups.map((g) => (
        <View
          key={g.trait}
          style={{
            borderWidth: 2,
            borderColor: picked[g.trait] ? C.ink : C.border,
            borderRadius: 16,
            backgroundColor: C.surface,
          }}
        >
          <Pressable
            onPress={() => setOpen(open === g.trait ? null : g.trait)}
            style={{ flexDirection: 'row', justifyContent: 'space-between', padding: 12 }}
            accessibilityRole="button"
          >
            <T w="semibold">{g.trait}</T>
            <Muted>{picked[g.trait]?.join(', ') || (open === g.trait ? '▲' : '▼')}</Muted>
          </Pressable>
          {open === g.trait ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, padding: 10, paddingTop: 0 }}>
              {g.values.map((v) => {
                const on = (picked[g.trait] ?? []).includes(v.value)
                return (
                  <Pressable
                    key={v.value}
                    onPress={() => toggle(g.trait, v.value)}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 999,
                      borderWidth: 1.5,
                      borderColor: on ? C.ink : C.border,
                      backgroundColor: on ? C.pinkSoft : C.bg,
                    }}
                  >
                    <T style={{ fontSize: 13 }}>
                      {v.value}
                      {v.total != null ? ` (${v.total})` : ''}
                    </T>
                  </Pressable>
                )
              })}
            </View>
          ) : null}
        </View>
      ))}
      <Muted>
        {Object.keys(picked).length
          ? 'Holders can accept only with an NFT that has these.'
          : 'Leave it empty for any NFT in the collection.'}
      </Muted>
    </View>
  )
}

/** Your NFTs from one collection (a trait offer: only the ones with its traits). */
function NftPicker({
  collectionAddress,
  traits,
  picked,
  onPick,
}: {
  collectionAddress: string
  traits: Record<string, string[]> | null
  picked: string | null
  onPick: (a: string) => void
}) {
  const q = useQuery({
    queryKey: ['my-nfts', collectionAddress],
    queryFn: () =>
      api<{ nfts: (Nft & { attributes?: { trait_type: string; value: unknown }[] })[] }>(
        `/api/my-nfts?collection=${collectionAddress}`,
      ),
  })
  if (q.isLoading) return <Loading label="Loading your NFTs" />
  if (q.error) return <ErrorText text={(q.error as Error).message} />
  const fits = (n: { attributes?: { trait_type: string; value: unknown }[] }) =>
    !traits ||
    Object.entries(traits).every(([t, vs]) =>
      (n.attributes ?? []).some((a) => a.trait_type === t && vs.includes(String(a.value))),
    )
  const list = (q.data?.nfts ?? []).filter(fits)
  if (!list.length)
    return (
      <Muted>
        {traits ? "You don't hold an NFT with these traits." : "You don't hold any NFTs from this collection."}
      </Muted>
    )
  return (
    <View style={{ gap: 8 }}>
      <T w="semibold">Which one?</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {list.map((n) => (
          <Pressable
            key={n.id}
            onPress={() => onPick(n.id)}
            style={{ width: '31.5%', gap: 4 }}
            accessibilityRole="radio"
            accessibilityState={{ selected: picked === n.id }}
          >
            <Image
              source={img(n.image) ? { uri: img(n.image) } : undefined}
              style={{
                width: '100%',
                aspectRatio: 1,
                borderRadius: 12,
                borderWidth: picked === n.id ? 4 : 2,
                borderColor: picked === n.id ? C.pinkDeep : C.ink,
                backgroundColor: C.pinkSoft,
              }}
            />
            <Muted numberOfLines={1} style={{ fontSize: 11 }}>
              {n.name}
            </Muted>
          </Pressable>
        ))}
      </View>
    </View>
  )
}
