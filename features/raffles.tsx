import { Pressable, View } from 'react-native'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { img, short, usd } from '@/lib/format'
import { Muted, Pill, T } from '@/components/ui'
import { timeLeft, useNow } from '@/features/auction'
import { C } from '@/constants/theme'

// Raffles: the card shown in lists, and what each state means (same wording as the website).

export type RaffleCardData = {
  id: string
  title: string
  prizeKind: 'nft' | 'sol' | 'token'
  prize: string
  image: string | null
  winners: number
  ticketUsd: number
  sold: number
  maxTickets: number
  minTickets: number | null
  endsAt: string
  phase: string
  creator: string
  gated: boolean
  gateName: string | null
}

export type RaffleDetail = RaffleCardData & {
  description: string
  prizeAsset: string | null
  prizeMint: string | null
  maxPerWallet: number | null
  gateCollection: string | null
  entrants: { wallet: string; tickets: number }[]
  winnersList: { place: number; wallet: string; ticket: number; prize: string; claimed: boolean }[]
  fairness: { seedHash: string; seed: string | null; slot: number | null; blockhash: string | null; drawnAt: string | null } | null
  me: {
    tickets: number
    isCreator: boolean
    won: { claimed: boolean }[]
    canRefund: boolean
    refunded: boolean
    canProceeds: boolean
    proceedsDone: boolean
    canReclaim: boolean
    reclaimed: boolean
    canCancel: boolean
  } | null
}

export const RAFFLE_PHASE: Record<string, { label: string; tint: string }> = {
  live: { label: 'Live', tint: C.mintSoft },
  drawing: { label: 'Drawing winners…', tint: C.yellow },
  drawn: { label: 'Winners drawn', tint: C.lilacSoft },
  refund: { label: 'Refunds open', tint: C.pinkSoft },
  unsold: { label: 'No tickets sold', tint: C.border },
  cancelled: { label: 'Cancelled', tint: C.border },
  pending: { label: 'Starting…', tint: C.yellow },
  failed: { label: 'Not started', tint: C.border },
}

const PRIZE_GLYPH = { nft: '🖼️', sol: '◎', token: '🪙' }

export function RaffleCard({ r }: { r: RaffleCardData }) {
  const now = useNow(r.phase === 'live' ? 1000 : 60_000)
  const p = RAFFLE_PHASE[r.phase] ?? RAFFLE_PHASE.live
  const pct = r.maxTickets ? Math.min(100, (r.sold / r.maxTickets) * 100) : 0
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={r.title}
      onPress={() => router.push({ pathname: '/raffle/[id]', params: { id: r.id } })}
      style={({ pressed }) => ({
        flexDirection: 'row',
        gap: 12,
        padding: 12,
        borderRadius: 22,
        borderWidth: 2.5,
        borderBottomWidth: pressed ? 2.5 : 5,
        borderColor: C.ink,
        backgroundColor: C.surface,
        transform: [{ translateY: pressed ? 2 : 0 }],
      })}
    >
      <View style={{ width: 92, height: 92, borderRadius: 16, overflow: 'hidden', borderWidth: 2, borderColor: C.ink, backgroundColor: C.lilacSoft, alignItems: 'center', justifyContent: 'center' }}>
        {r.image ? (
          <Image source={{ uri: img(r.image)! }} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={150} />
        ) : (
          <T style={{ fontSize: 40 }}>{PRIZE_GLYPH[r.prizeKind] ?? '🎁'}</T>
        )}
      </View>
      <View style={{ flex: 1, gap: 5, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          <Pill tint={p.tint}>{p.label}</Pill>
          {r.gated ? <Pill tint={C.yellow}>Holders only</Pill> : null}
        </View>
        <T w="bold" style={{ fontSize: 16 }} numberOfLines={2}>
          {r.title}
        </T>
        <Muted numberOfLines={1}>
          {usd(r.ticketUsd)} a ticket{r.winners > 1 ? ` · ${r.winners} winners` : ''}
        </Muted>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: C.border, overflow: 'hidden' }}>
          <View style={{ width: `${pct}%`, height: '100%', backgroundColor: C.pink }} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
          <Muted style={{ fontSize: 12 }}>{r.sold.toLocaleString('en-US')} sold</Muted>
          <Muted style={{ fontSize: 12 }}>{r.phase === 'live' ? `Ends in ${timeLeft(r.endsAt, now)}` : `by ${short(r.creator)}`}</Muted>
        </View>
      </View>
    </Pressable>
  )
}
