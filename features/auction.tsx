import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { Button, Card, Muted, Pill, T } from '@/components/ui'
import { C } from '@/constants/theme'
import { short, usd } from '@/lib/format'

// Timed auctions: the box on an NFT's page (highest bid, countdown, bids) and a live countdown.

export type Auction = {
  id: string
  seller: string
  mine: boolean
  status: string
  startUsd: number
  endsAt: string | null
  bids: number
  top: { usd: number; tokens: string; wallet: string; mine: boolean } | null
  minNextUsd: number
  history: { id: string; wallet: string; usd: number; status: string; mine: boolean }[]
  busy: boolean
}

export function useNow(every = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), every)
    return () => clearInterval(t)
  }, [every])
  return now
}

export function timeLeft(at: string | null, now: number) {
  if (!at) return ''
  const ms = new Date(at).getTime() - now
  if (!Number.isFinite(ms)) return ''
  if (ms <= 0) return 'Ended'
  const s = Math.floor(ms / 1000)
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  if (d > 0) return `${d}d ${h}h`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m ${String(s % 60).padStart(2, '0')}s`
}

export function Countdown({ at }: { at: string | null }) {
  const now = useNow()
  const ms = at ? new Date(at).getTime() - now : 0
  return (
    <T w="bold" style={{ color: ms > 0 && ms < 5 * 60_000 ? C.pinkDeep : C.ink, fontVariant: ['tabular-nums'] }}>
      {timeLeft(at, now)}
    </T>
  )
}

export function AuctionBox({
  a,
  name,
  onBid,
  onCancel,
}: {
  a: Auction
  name?: string | null
  onBid: () => void
  onCancel: () => void
}) {
  const now = useNow()
  const ended = !a.endsAt || new Date(a.endsAt).getTime() <= now || a.status !== 'ACTIVE'
  return (
    <Card style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Pill tint={C.pinkSoft}>🔨 Auction</Pill>
        {ended ? (
          <Muted>Ended</Muted>
        ) : (
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <Muted>Ends in</Muted>
            <Countdown at={a.endsAt} />
          </View>
        )}
      </View>
      <View style={{ flexDirection: 'row', gap: 30 }}>
        <View style={{ gap: 2 }}>
          <Muted>{a.top ? 'Highest bid' : 'Starting price'}</Muted>
          <T w="bold" style={{ fontSize: 28 }}>
            {usd(a.top ? a.top.usd : a.startUsd)}
          </T>
          <Muted>{a.top ? `${a.top.tokens} by ${a.top.mine ? 'you' : short(a.top.wallet)}` : 'No bids yet'}</Muted>
        </View>
        <View style={{ gap: 2 }}>
          <Muted>Bids</Muted>
          <T w="bold" style={{ fontSize: 28 }}>
            {a.bids}
          </T>
        </View>
      </View>
      {ended ? (
        <Muted>
          {a.top
            ? `The auction is over. ${name || 'The NFT'} is going to the highest bidder now.`
            : "The auction is over with no bids. It's going back to the seller."}
        </Muted>
      ) : a.mine ? (
        <View style={{ gap: 8 }}>
          <Muted>
            {a.bids
              ? "You can't cancel once someone has bid. The highest bid wins when it ends."
              : 'You can cancel until someone bids.'}
          </Muted>
          {!a.bids ? <Button kind="ghost" title="Cancel auction" disabled={a.busy} onPress={onCancel} /> : null}
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          <Muted>{a.top?.mine ? "You're the highest bidder." : `Next bid: at least ${usd(a.minNextUsd)}`}</Muted>
          <Button title={a.top?.mine ? 'Raise your bid' : 'Place a bid'} disabled={a.busy} onPress={onBid} />
        </View>
      )}
      {a.history.length ? (
        <View style={{ gap: 6 }}>
          <T w="semibold">Bids</T>
          {a.history.map((b) => (
            <View key={b.id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Muted>{b.mine ? 'you' : short(b.wallet)}</Muted>
              <T
                w="semibold"
                style={{
                  textDecorationLine: b.status === 'ACTIVE' || b.status === 'WON' ? 'none' : 'line-through',
                  opacity: b.status === 'ACTIVE' || b.status === 'WON' ? 1 : 0.6,
                }}
              >
                {usd(b.usd)}
                {b.status === 'WON' ? ' · won' : b.status === 'REFUNDING' || b.status === 'REFUNDED' ? ' · outbid' : ''}
              </T>
            </View>
          ))}
        </View>
      ) : null}
      <Muted style={{ fontSize: 12 }}>
        A bid in the last 5 minutes adds 5 more minutes. Outbid bids go back to the bidder automatically.
      </Muted>
    </Card>
  )
}
