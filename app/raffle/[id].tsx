import { useState } from 'react'
import { Pressable, RefreshControl, Share, View } from 'react-native'
import { Image } from 'expo-image'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'
import { useNeedSignIn } from '@/lib/need'
import { img, short, usd } from '@/lib/format'
import { Button, Card, ErrorBox, Loading, Muted, Pill, SectionTitle, T } from '@/components/ui'
import { Screen, Stats } from '@/components/kit'
import { TxSheet, type Job } from '@/features/tx'
import { jobs } from '@/features/jobs'
import { timeLeft, useNow } from '@/features/auction'
import { RAFFLE_PHASE, type RaffleDetail } from '@/features/raffles'
import { C } from '@/constants/theme'
import { AppConfig } from '@/constants/app-config'

// One raffle: prize, countdown, buy tickets, entrants, winners, refunds / ticket money / prize back, and the fairness proof.

function Qty({ n, cap, onChange }: { n: number; cap: number; onChange: (n: number) => void }) {
  const [note, setNote] = useState(false)
  const set = (v: number) => {
    const clamped = Math.max(1, Math.min(cap, Math.round(v) || 1))
    setNote(v > cap)
    onChange(clamped)
  }
  const btn = (label: string, v: number, off: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label === '−' ? 'One less' : label === '+' ? 'One more' : 'As many as I can'}
      disabled={off}
      onPress={() => set(v)}
      style={{ minWidth: 48, height: 48, paddingHorizontal: 12, borderRadius: 16, borderWidth: 2.5, borderColor: C.ink, backgroundColor: off ? C.border : C.surface, alignItems: 'center', justifyContent: 'center', opacity: off ? 0.5 : 1 }}
    >
      <T w="bold" style={{ fontSize: label.length > 1 ? 14 : 20 }}>
        {label}
      </T>
    </Pressable>
  )
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {btn('−', n - 1, n <= 1)}
        <View style={{ flex: 1, height: 48, borderRadius: 16, borderWidth: 2.5, borderColor: C.ink, backgroundColor: C.pinkSoft, alignItems: 'center', justifyContent: 'center' }}>
          <T w="bold" style={{ fontSize: 20 }}>
            {n}
          </T>
        </View>
        {btn('+', n + 1, n >= cap)}
        {btn('Max', cap, n >= cap)}
      </View>
      {note ? <Muted>That&apos;s as many as you can buy right now.</Muted> : null}
    </View>
  )
}

export default function RaffleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { user } = useSession()
  const need = useNeedSignIn()
  const now = useNow()
  const [n, setN] = useState(1)
  const [job, setJob] = useState<Job | null>(null)
  const [cancel, setCancel] = useState(false)
  const q = useQuery({
    queryKey: ['raffle', id, user?.wallet],
    refetchInterval: 15_000,
    queryFn: () => api<RaffleDetail>(`/api/raffles/${encodeURIComponent(String(id))}`, { auth: Boolean(user?.wallet) }),
  })
  const r = q.data
  if (q.isLoading) return <Loading label="Opening the raffle" />
  if (q.error || !r) {
    return (
      <View style={{ padding: 16 }}>
        <ErrorBox message={q.error ? (q.error as Error).message : 'Raffle not found'} onRetry={() => q.refetch()} />
      </View>
    )
  }
  const p = RAFFLE_PHASE[r.phase] ?? RAFFLE_PHASE.live
  const me = r.me
  const left = Math.max(0, r.maxTickets - r.sold)
  const perWalletLeft = r.maxPerWallet != null ? Math.max(0, r.maxPerWallet - (me?.tickets ?? 0)) : Infinity
  const cap = Math.max(1, Math.min(left, perWalletLeft))
  const live = r.phase === 'live'
  const done = (changed: boolean) => {
    setJob(null)
    setCancel(false)
    if (changed) q.refetch()
  }
  const link = `${AppConfig.uri}/raffles/${r.id}`

  return (
    <Screen refresh={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={C.pinkDeep} colors={[C.pinkDeep]} />}>
      <Stack.Screen options={{ title: r.title }} />
      <View style={{ borderRadius: 24, overflow: 'hidden', borderWidth: 2.5, borderColor: C.ink, backgroundColor: C.lilacSoft, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' }}>
        {r.image ? (
          <Image source={{ uri: img(r.image)! }} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={200} />
        ) : (
          <T style={{ fontSize: 90 }}>{r.prizeKind === 'sol' ? '◎' : r.prizeKind === 'token' ? '🪙' : '🎁'}</T>
        )}
      </View>
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          <Pill tint={p.tint}>{p.label}</Pill>
          {r.gated ? <Pill tint={C.yellow}>{r.gateName ? `${r.gateName} holders only` : 'Holders only'}</Pill> : null}
        </View>
        <T w="bold" style={{ fontSize: 26 }}>
          {r.title}
        </T>
        <Muted>
          Prize: {r.prize}
          {r.winners > 1 ? ` · shared by ${r.winners} winners` : ''}
        </Muted>
        {r.description ? <T style={{ fontSize: 15 }}>{r.description}</T> : null}
        <Pressable onPress={() => router.push({ pathname: '/u/[wallet]', params: { wallet: r.creator } })} accessibilityRole="link">
          <Muted>
            Started by <T w="semibold" style={{ color: C.pinkDeep }}>{short(r.creator)}</T>
          </Muted>
        </Pressable>
      </View>

      <Stats
        items={[
          ['Ticket', usd(r.ticketUsd)],
          ['Sold', r.sold.toLocaleString('en-US')],
          [live ? 'Ends in' : 'Ended', live ? timeLeft(r.endsAt, now) : new Date(r.endsAt).toLocaleDateString()],
          ['Yours', String(me?.tickets ?? 0)],
        ]}
      />
      {r.minTickets ? <Muted>It needs {r.minTickets.toLocaleString('en-US')} tickets sold to draw, otherwise everyone gets a full refund.</Muted> : null}

      {live ? (
        <Card style={{ gap: 12 }}>
          <SectionTitle>Buy tickets</SectionTitle>
          {!user?.wallet ? (
            <Button title="Sign in to buy tickets" onPress={() => router.push('/sign-in')} />
          ) : me?.isCreator ? (
            <Muted>This is your raffle, so you can&apos;t enter it.</Muted>
          ) : perWalletLeft <= 0 ? (
            <Muted>You already hold as many tickets as one wallet can.</Muted>
          ) : (
            <>
              <Qty n={Math.min(n, cap)} cap={cap} onChange={setN} />
              <Button
                title={`Buy ${Math.min(n, cap)} ${Math.min(n, cap) === 1 ? 'ticket' : 'tickets'} · ${usd(r.ticketUsd * Math.min(n, cap))}`}
                onPress={() => need(() => setJob(jobs.raffleBuy(r, Math.min(n, cap), r.ticketUsd)))}
              />
              <Muted>Paid in ${AppConfig.tokenSymbol} at the live price, plus the usual Candybook fee (lower for holders).</Muted>
            </>
          )}
        </Card>
      ) : null}

      {me?.won?.length ? (
        <Card tint={C.mintSoft} style={{ gap: 4 }}>
          <T w="bold" style={{ fontSize: 18 }}>
            🎉 You won!
          </T>
          <Muted>{me.won.every((w) => w.claimed) ? 'Your prize is in your wallet.' : 'Your prize is on its way to your wallet. It arrives automatically in a minute or two.'}</Muted>
        </Card>
      ) : null}
      {me?.canRefund ? (
        <View style={{ gap: 6 }}>
          <Button title="Get my refund" onPress={() => setJob(jobs.raffle(r.id, 'refund', 'Get my refund', 'Refunded: everything you paid is back in your wallet.'))} />
          <Muted>This raffle didn&apos;t reach its minimum, so you get back everything you paid, fee included.</Muted>
        </View>
      ) : null}
      {me?.refunded ? <T w="semibold" style={{ color: C.up }}>Refunded.</T> : null}
      {me?.canProceeds ? <Button kind="mint" title="Collect ticket money" onPress={() => setJob(jobs.raffle(r.id, 'proceeds', 'Collect ticket money', `The ticket money is in your wallet in $${AppConfig.tokenSymbol}.`))} /> : null}
      {me?.isCreator && me.proceedsDone ? <T w="semibold" style={{ color: C.up }}>Ticket money collected.</T> : null}
      {me?.canReclaim ? <Button kind="lilac" title="Take back the prize" onPress={() => setJob(jobs.raffle(r.id, 'reclaim', 'Take back the prize', 'The prize is back in your wallet.'))} /> : null}
      {me?.isCreator && me.reclaimed ? <T w="semibold" style={{ color: C.up }}>Prize returned to you.</T> : null}
      {me?.canCancel ? (
        cancel ? (
          <Card tint={C.pinkSoft} style={{ gap: 10 }}>
            <T w="semibold">Cancel this raffle and take the prize back? Nobody has bought a ticket yet.</T>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button style={{ flex: 1 }} kind="ghost" small title="Keep it" onPress={() => setCancel(false)} />
              <Button style={{ flex: 1 }} small title="Cancel raffle" onPress={() => setJob(jobs.raffle(r.id, 'reclaim', 'Cancel & take back the prize', 'Cancelled. The prize is back in your wallet.'))} />
            </View>
          </Card>
        ) : (
          <Button kind="ghost" small title="Cancel raffle" onPress={() => setCancel(true)} />
        )
      ) : null}

      <Button kind="ghost" small title="Share raffle" onPress={() => void Share.share({ message: `${r.title} ${link}` })} />

      {r.winnersList?.length ? (
        <Card style={{ gap: 8 }}>
          <SectionTitle>Winners</SectionTitle>
          {r.winnersList.map((w) => (
            <Pressable key={w.place} onPress={() => router.push({ pathname: '/u/[wallet]', params: { wallet: w.wallet } })} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, paddingVertical: 4 }}>
              <T w="semibold">
                {w.place === 1 ? '🥇' : w.place === 2 ? '🥈' : w.place === 3 ? '🥉' : `#${w.place}`} {short(w.wallet)}
              </T>
              <Muted numberOfLines={1} style={{ flexShrink: 1 }}>
                ticket {w.ticket} · {w.prize}
              </Muted>
            </Pressable>
          ))}
        </Card>
      ) : null}

      {r.entrants?.length ? (
        <Card style={{ gap: 6 }}>
          <SectionTitle>Entrants</SectionTitle>
          {r.entrants.slice(0, 50).map((e) => (
            <Pressable key={e.wallet} onPress={() => router.push({ pathname: '/u/[wallet]', params: { wallet: e.wallet } })} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
              <T>{e.wallet === user?.wallet ? 'You' : short(e.wallet)}</T>
              <Muted>
                {e.tickets} {e.tickets === 1 ? 'ticket' : 'tickets'}
              </Muted>
            </Pressable>
          ))}
          {r.entrants.length > 50 ? <Muted>…and {r.entrants.length - 50} more</Muted> : null}
        </Card>
      ) : null}

      {r.fairness ? (
        <Card style={{ gap: 6 }}>
          <SectionTitle>Provably fair</SectionTitle>
          <Muted>
            A secret seed was locked in when the raffle started (its hash is below). At the draw it&apos;s mixed with a Solana block hash nobody can predict, and winners are picked from that, skipping wallets that already won.
          </Muted>
          <Muted selectable style={{ fontSize: 12 }}>
            Seed hash: {r.fairness.seedHash}
          </Muted>
          {r.fairness.seed ? (
            <>
              <Muted selectable style={{ fontSize: 12 }}>
                Seed: {r.fairness.seed}
              </Muted>
              <Muted selectable style={{ fontSize: 12 }}>
                Block {r.fairness.slot}: {r.fairness.blockhash}
              </Muted>
            </>
          ) : null}
        </Card>
      ) : null}

      {job ? <TxSheet job={job} onClose={done} /> : null}
    </Screen>
  )
}
