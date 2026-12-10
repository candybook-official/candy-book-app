import { RefreshControl, View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { amount, usd } from '@/lib/format'
import { Card, ErrorBox, Loading, Muted, SectionTitle, T } from '@/components/ui'
import { Screen, Stats } from '@/components/kit'
import { C } from '@/constants/theme'

// Burn tracker: every payment on Candybook burns part of the fee in $CANDYBOOK.

type Burn = {
  symbol: string
  priceUsd: number
  burned: number
  burnedUsd: number
  treasury: number
  treasuryUsd: number
  payments: number
  burnedPct: number | null
  bySource: { kind: string; label: string; burned: number; treasury: number; payments: number }[]
  days: { day: string; burned: number; treasury: number }[]
  fees: { feePct: number; holderFeePct: number; holderThresholdUsd: number }
}

export default function BurnScreen() {
  const q = useQuery({ queryKey: ['burn'], queryFn: () => api<Burn>('/api/burn', { auth: false }) })
  const d = q.data
  if (q.isLoading) return <Loading label="Counting the burn" />
  if (q.error || !d) return <View style={{ padding: 16 }}><ErrorBox message={q.error ? (q.error as Error).message : 'Not available'} onRetry={() => q.refetch()} /></View>
  const days = d.days.slice(-30)
  const top = Math.max(1, ...days.map((x) => x.burned))
  return (
    <Screen refresh={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={C.pinkDeep} colors={[C.pinkDeep]} />}>
      <Card tint={C.pinkSoft} style={{ alignItems: 'center', gap: 4 }}>
        <T style={{ fontSize: 44 }}>🔥</T>
        <T w="bold" style={{ fontSize: 30 }} numberOfLines={1} adjustsFontSizeToFit>
          {amount(d.burned, 0)} ${d.symbol}
        </T>
        <Muted>burned so far · {usd(d.burnedUsd)}</Muted>
        {d.burnedPct != null ? <Muted>{d.burnedPct.toFixed(2)}% of the supply</Muted> : null}
      </Card>
      <Stats
        items={[
          ['Treasury', `${amount(d.treasury, 0)}`],
          ['Treasury USD', usd(d.treasuryUsd)],
          ['Payments', d.payments.toLocaleString('en-US')],
          ['Price', usd(d.priceUsd)],
        ]}
      />
      <Card style={{ gap: 10 }}>
        <SectionTitle>Last 30 days</SectionTitle>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 120, gap: 2 }}>
          {days.map((x) => (
            <View key={x.day} style={{ flex: 1, height: `${Math.max(2, (x.burned / top) * 100)}%`, backgroundColor: x.burned ? C.pink : C.border, borderTopLeftRadius: 3, borderTopRightRadius: 3 }} />
          ))}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Muted style={{ fontSize: 11 }}>{days[0]?.day ?? ''}</Muted>
          <Muted style={{ fontSize: 11 }}>{days[days.length - 1]?.day ?? ''}</Muted>
        </View>
      </Card>
      <Card style={{ gap: 4 }}>
        <SectionTitle>Where it comes from</SectionTitle>
        {d.bySource.length ? (
          d.bySource.map((s) => (
            <View key={s.kind} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, paddingVertical: 6 }}>
              <View style={{ flex: 1 }}>
                <T w="semibold">{s.label}</T>
                <Muted>{s.payments.toLocaleString('en-US')} payments</Muted>
              </View>
              <T w="bold">🔥 {amount(s.burned, 0)}</T>
            </View>
          ))
        ) : (
          <Muted>Nothing burned yet.</Muted>
        )}
      </Card>
      <Card tint={C.lilacSoft} style={{ gap: 4 }}>
        <SectionTitle>Fees</SectionTitle>
        <Muted>
          Candybook takes a {d.fees.feePct}% fee on payments ({d.fees.holderFeePct}% if you hold at least {usd(d.fees.holderThresholdUsd)} of ${d.symbol}). Part of every fee is burned for good.
        </Muted>
      </Card>
    </Screen>
  )
}
