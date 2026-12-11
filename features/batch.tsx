import { useRef, useState } from 'react'
import { View } from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import * as Haptics from 'expo-haptics'
import { api } from '@/lib/api'
import { useSession, WalletCancelled } from '@/lib/session'
import { usd } from '@/lib/format'
import { Button, Card, Muted, T } from '@/components/ui'
import { Sheet } from '@/components/kit'
import { formatError } from '@/utils/format-error'
import { C } from '@/constants/theme'

/*
 * Several transactions in one go: sweeps, buy floor, the cart, mint sweeps, listing several. Any number:
 * each group is prepared right before it's signed (so it's fresh) and the wallet approves a whole group in
 * one prompt. Short on $CANDYBOOK? It buys what's missing with SOL first (one more approval), then carries on.
 */

type One = { id: string; transaction: string; summary?: string }
type Prepared = One | { batch: One[]; skipped?: string[] } | { needTopUp: { cents: number } }

export type BatchPart = {
  prepareUrl: string
  submitUrl: string
  /** How many in all (null: the server decides). */
  count: number
  /** A fixed list (like the cart) goes through in order: `from` is where this group starts. */
  fixed?: boolean
  body: (n: number, from: number) => Record<string, unknown>
}
export type BatchJob = { title: string; intro?: string; parts: BatchPart[]; actionLabel: string; doneText: string }

const GROUP = 25
const MARKET = { prepareUrl: '/api/market/prepare', submitUrl: '/api/market/submit' }
const POOL = { prepareUrl: '/api/pool/prepare', submitUrl: '/api/pool/submit' }
const MINT = { prepareUrl: '/api/mint/prepare', submitUrl: '/api/mint/submit' }
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** The batch jobs, the same as the website's. */
export const batchJobs = {
  sweep: (
    c: { id: string; name: string },
    o: { count: number; sort: string; traits: Record<string, string[]>; maxUsd?: number | null },
  ): BatchJob => ({
    title: `Sweep ${c.name}`,
    parts: [
      {
        ...MARKET,
        count: o.count,
        body: (n) => ({
          action: 'sweep',
          collectionId: c.id,
          count: n,
          maxUsd: o.maxUsd ?? null,
          sort: o.sort,
          traits: o.traits,
        }),
      },
    ],
    actionLabel: 'Buy',
    doneText: "Bought! They're in your wallet.",
  }),
  poolSweep: (
    c: { id: string; name: string },
    o: { count: number; sort: string; traits: Record<string, string[]> },
  ): BatchJob => ({
    title: `Sweep the ${c.name} pool`,
    parts: [
      {
        ...POOL,
        count: o.count,
        body: (n) => ({ action: 'sweep', collectionId: c.id, count: n, sort: o.sort, traits: o.traits }),
      },
    ],
    actionLabel: 'Buy',
    doneText: "Bought! They're in your wallet.",
  }),
  mintSweep: (
    c: { id: string; name: string },
    o: { count: number; sort: string; traits: Record<string, string[]>; phase: number; ref?: string | null },
  ): BatchJob => ({
    title: `Mint ${o.count.toLocaleString('en-US')} from ${c.name}`,
    parts: [
      {
        ...MINT,
        count: o.count,
        body: (n) => ({
          collectionId: c.id,
          phase: o.phase,
          ref: o.ref || undefined,
          sweep: { count: n, sort: o.sort, traits: o.traits },
        }),
      },
    ],
    actionLabel: 'Mint',
    doneText: "Minted! They're in your wallet.",
  }),
  buySet: (listings: { id: string }[]): BatchJob => ({
    title: `Buy ${listings.length} NFT${listings.length === 1 ? '' : 's'}`,
    parts: [
      {
        ...MARKET,
        count: listings.length,
        fixed: true,
        body: (n, from) => ({ action: 'buy_set', listingIds: listings.slice(from, from + n).map((l) => l.id) }),
      },
    ],
    actionLabel: 'Buy',
    doneText: "Bought! They're in your wallet.",
  }),
  floor: (
    c: { id: string },
    plan: { count: number; listings: number; pool: number; mint: number; phase: number | null },
    ref?: string | null,
  ): BatchJob => ({
    title: `Buy ${plan.count.toLocaleString('en-US')} at the floor`,
    parts: [
      plan.listings > 0
        ? {
            ...MARKET,
            count: plan.listings,
            body: (n: number) => ({ action: 'sweep', collectionId: c.id, count: n, sort: 'price' }),
          }
        : null,
      plan.pool > 0
        ? {
            ...POOL,
            count: plan.pool,
            body: (n: number) => ({ action: 'sweep', collectionId: c.id, count: n, sort: 'old' }),
          }
        : null,
      plan.mint > 0
        ? {
            ...MINT,
            count: plan.mint,
            body: (n: number) => ({
              collectionId: c.id,
              phase: plan.phase,
              ref: ref || undefined,
              random: { count: n },
            }),
          }
        : null,
    ].filter(Boolean) as BatchPart[],
    actionLabel: 'Buy',
    doneText: "Bought! They're in your wallet.",
  }),
  bulkList: (items: { asset: string; usd: number }[]): BatchJob => ({
    title: `List ${items.length} NFTs`,
    parts: [
      {
        ...MARKET,
        count: items.length,
        fixed: true,
        body: (n, from) => ({ action: 'bulk_list', items: items.slice(from, from + n) }),
      },
    ],
    actionLabel: 'List',
    doneText: "Listed! They're on the marketplace now.",
  }),
}

export function BatchSheet({ job, onClose }: { job: BatchJob; onClose: (changed: boolean) => void }) {
  const { signMany } = useSession()
  const qc = useQueryClient()
  const [step, setStep] = useState('')
  const [done, setDone] = useState(0)
  const [failed, setFailed] = useState(0)
  const [notes, setNotes] = useState<string[]>([])
  const [topUp, setTopUp] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [running, setRunning] = useState(false)
  const [finished, setFinished] = useState(false)
  // Where the run is, so it carries on after a top-up.
  const at = useRef({ part: 0, got: 0, offset: 0 })
  const total = job.parts.reduce((n, p) => n + p.count, 0)
  const note = (m: string) => setNotes((n) => (n.includes(m) ? n : [...n, m]))

  const call = async <R,>(url: string, body: unknown): Promise<R> => {
    for (let tries = 0; ; tries++) {
      try {
        return await api<R>(url, { body })
      } catch (e) {
        if (tries >= 4 || !/too many/i.test(formatError(e))) throw e
        setStep('Busy right now, trying again in a moment…')
        await sleep(15_000)
      }
    }
  }

  async function run() {
    setRunning(true)
    setError('')
    let ok = done
    let bad = failed
    try {
      for (; at.current.part < job.parts.length; at.current = { part: at.current.part + 1, got: 0, offset: 0 }) {
        const part = job.parts[at.current.part]
        for (;;) {
          const left = part.count - (part.fixed ? at.current.offset : at.current.got)
          if (left <= 0) break
          const want = Math.min(GROUP, left)
          setStep('Getting them ready')
          const p = await call<Prepared>(part.prepareUrl, part.body(want, at.current.offset))
          if ('needTopUp' in p) {
            setTopUp(p.needTopUp.cents)
            setStep('')
            setRunning(false)
            return
          }
          const list = 'batch' in p ? p.batch : [p]
          if ('batch' in p) p.skipped?.forEach(note)
          if (!list.length) break
          setStep(list.length > 1 ? `Approve ${list.length} in your wallet (one prompt)` : 'Approve it in your wallet')
          let signed: string[]
          try {
            signed = await signMany(list.map((t) => t.transaction))
          } catch (e) {
            api('/api/holds/release', { body: { ids: list.map((t) => t.id) } }).catch(() => undefined)
            throw e
          }
          for (let i = 0; i < list.length; i++) {
            setStep(`Sending ${ok + bad + 1}${total ? ` of ${total}` : ''}`)
            try {
              await call(part.submitUrl, { id: list[i].id, signed: signed[i] })
              ok += 1
              setDone(ok)
            } catch (e) {
              bad += 1
              setFailed(bad)
              note(formatError(e))
            }
          }
          at.current.got += list.length
          at.current.offset += part.fixed ? want : list.length
          if ('batch' in p && p.skipped?.some((m) => /limit|sold out|ended|paused|no more|nothing/i.test(m))) break
        }
      }
      setStep('')
      setFinished(true)
      if (ok) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined)
    } catch (e) {
      setStep('')
      setError(e instanceof WalletCancelled ? e.message : formatError(e))
    } finally {
      setRunning(false)
      qc.invalidateQueries()
    }
  }

  async function buyThenGo() {
    if (topUp == null) return
    setRunning(true)
    setError('')
    try {
      const buy = await api<One>('/api/wallet/prepare', { body: { action: 'buy', cents: topUp } })
      const [signed] = await signMany([buy.transaction])
      await api('/api/wallet/submit', { body: { id: buy.id, signed } })
      setTopUp(null)
      setRunning(false)
      await run()
    } catch (e) {
      setRunning(false)
      setError(e instanceof WalletCancelled ? e.message : formatError(e))
    }
  }

  return (
    <Sheet title={job.title} onClose={() => !running && onClose(done > 0)}>
      {job.intro ? <Muted>{job.intro}</Muted> : null}
      {finished ? (
        <Card tint={done ? C.mintSoft : C.pinkSoft} style={{ gap: 6 }}>
          <T w="bold" style={{ fontSize: 18 }}>
            {done ? job.doneText : 'Nothing went through.'}
          </T>
          <Muted>
            {done} done{failed ? ` · ${failed} didn't go through` : ''}
          </Muted>
        </Card>
      ) : topUp != null ? (
        <Card tint={C.yellow} style={{ gap: 8 }}>
          <T w="semibold">
            You need about {usd(topUp / 100)} more $CANDYBOOK. Buy it with SOL first (one approval), then it carries on.
          </T>
          <Button
            title={running ? 'Buying…' : `Buy ${usd(topUp / 100)} of $CANDYBOOK`}
            disabled={running}
            onPress={buyThenGo}
          />
        </Card>
      ) : (
        <View style={{ gap: 10 }}>
          {total ? (
            <Muted>
              {total.toLocaleString('en-US')} in all. Your wallet approves them in groups, one prompt per group.
            </Muted>
          ) : null}
          {running || done ? (
            <Card style={{ gap: 4 }}>
              <T w="semibold">{step || 'Working…'}</T>
              <Muted>
                {done} done{failed ? ` · ${failed} failed` : ''}
              </Muted>
            </Card>
          ) : null}
          {!running ? <Button title={done ? 'Carry on' : job.actionLabel} onPress={run} /> : null}
        </View>
      )}
      {notes.length ? (
        <View style={{ gap: 2 }}>
          {notes.slice(0, 6).map((n) => (
            <Muted key={n}>• {n}</Muted>
          ))}
        </View>
      ) : null}
      {error ? <T style={{ color: C.down }}>{error}</T> : null}
      {finished || (!running && !done) ? (
        <Button kind="ghost" small title="Close" onPress={() => onClose(done > 0)} />
      ) : null}
    </Sheet>
  )
}
