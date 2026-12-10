import { ReactNode } from 'react'
import { View } from 'react-native'
import { Muted, Pill, T } from '@/components/ui'
import { C } from '@/constants/theme'
import { short, usd } from '@/lib/format'

export type Offer = {
  id: string
  asset: string | null
  wallet: string
  tokens: string
  usdNow: number
  usdThen: number
  quantity: number
  left: number
  traits: Record<string, string[]> | null
  expiresAt: string | null
  busy: boolean
  mine: boolean
  collectionName?: string
  slug?: string
  collectionAddress?: string
  nftName?: string | null
}

export function TraitChips({ traits }: { traits: Record<string, string[]> | null | undefined }) {
  if (!traits) return null
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
      {Object.entries(traits).map(([t, vs]) => (
        <Pill key={t} tint={C.lilacSoft}>{`${t}: ${vs.join(' or ')}`}</Pill>
      ))}
    </View>
  )
}

/** One offer: its value now, who made it, how many it wants, and an action on the right. */
export function OfferRow({ o, action }: { o: Offer; action?: ReactNode }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 8,
        borderTopWidth: 1.5,
        borderColor: C.border,
      }}
    >
      <View style={{ flex: 1, gap: 3 }}>
        <T w="bold" style={{ fontSize: 16 }}>
          {usd(o.usdNow)}
          <Muted> · {o.tokens}</Muted>
        </T>
        <Muted>
          by {o.mine ? 'you' : short(o.wallet)}
          {o.quantity > 1 ? ` · ${o.left} of ${o.quantity} left` : ''}
        </Muted>
        <TraitChips traits={o.traits} />
      </View>
      {action}
    </View>
  )
}
