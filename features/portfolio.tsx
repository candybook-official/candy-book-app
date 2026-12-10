import { Pressable, View } from 'react-native'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'
import { img, usd } from '@/lib/format'
import { Card, Loading, Muted, SectionTitle, T } from '@/components/ui'
import { C } from '@/constants/theme'

// What your Candybook NFTs are worth at floor, and your fee right now (same as the website's wallet page).

type Portfolio = {
  totalUsd: number
  changeUsd: number
  changePct: number | null
  nfts: number
  collections: { slug: string; name: string; image: string | null; count: number; floorUsd: number | null; valueUsd: number; listed: number; changePct: number | null }[]
}
type Fee = { feeBps: number; holder: boolean; valueUsd: number; shortfallUsd: number; thresholdUsd: number; holderBps: number }

const pct = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(1)}%`

export function PortfolioCard() {
  const { user } = useSession()
  const q = useQuery({ queryKey: ['portfolio', user?.wallet], enabled: Boolean(user?.wallet), queryFn: () => api<Portfolio>('/api/portfolio') })
  if (q.error) return null
  const d = q.data
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <SectionTitle>Your NFTs are worth</SectionTitle>
        {d ? <Muted>{d.nfts.toLocaleString('en-US')} NFTs at floor</Muted> : null}
      </View>
      {!d ? (
        <Loading label="Adding it up" />
      ) : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <T w="bold" style={{ fontSize: 30 }}>
              {usd(d.totalUsd)}
            </T>
            {d.changePct != null && Math.abs(d.changeUsd) >= 0.005 ? (
              <T w="semibold" style={{ color: d.changeUsd >= 0 ? C.up : C.down }}>
                {d.changeUsd >= 0 ? '▲' : '▼'} {usd(Math.abs(d.changeUsd))} ({pct(d.changePct)}) today
              </T>
            ) : null}
          </View>
          {d.collections.length ? (
            d.collections.slice(0, 8).map((c) => (
              <Pressable key={c.slug} onPress={() => router.push({ pathname: '/c/[slug]', params: { slug: c.slug } })} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, opacity: pressed ? 0.6 : 1 })}>
                <View style={{ width: 40, height: 40, borderRadius: 10, overflow: 'hidden', backgroundColor: C.pinkSoft, alignItems: 'center', justifyContent: 'center' }}>
                  {c.image ? <Image source={{ uri: img(c.image)! }} style={{ width: '100%', height: '100%' }} /> : <T>🍬</T>}
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T w="semibold" numberOfLines={1}>
                    {c.name}
                  </T>
                  <Muted numberOfLines={1}>
                    {c.count} × {c.floorUsd != null ? usd(c.floorUsd) : 'no floor'}
                    {c.listed ? ` · ${c.listed} listed` : ''}
                  </Muted>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <T w="bold">{usd(c.valueUsd)}</T>
                  {c.changePct != null && Math.abs(c.changePct) >= 0.05 ? <Muted style={{ color: c.changePct >= 0 ? C.up : C.down }}>{pct(c.changePct)}</Muted> : null}
                </View>
              </Pressable>
            ))
          ) : (
            <Muted>No Candybook NFTs in this wallet yet.</Muted>
          )}
        </>
      )}
    </Card>
  )
}

export function FeeCard() {
  const { user } = useSession()
  const q = useQuery({ queryKey: ['fee', user?.wallet], enabled: Boolean(user?.wallet), queryFn: () => api<Fee>(`/api/fee?wallet=${user!.wallet}`, { auth: false }) })
  const f = q.data
  if (!f) return null
  return (
    <Card tint={f.holder ? C.mintSoft : undefined} style={{ gap: 4 }}>
      <Muted>Your fee right now</Muted>
      <T w="bold" style={{ fontSize: 26 }}>
        {(f.feeBps / 100).toFixed(1)}%
      </T>
      <Muted>
        {f.holder
          ? `Holder rate: you hold ${usd(f.valueUsd)} of $CANDYBOOK.`
          : `Hold ${usd(f.shortfallUsd)} more of $CANDYBOOK (${usd(f.thresholdUsd)} total) to pay ${(f.holderBps / 100).toFixed(1)}%.`}
      </Muted>
    </Card>
  )
}
