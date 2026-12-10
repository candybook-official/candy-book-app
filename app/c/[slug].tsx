import { RefreshControl, ScrollView, View } from 'react-native'
import { Image } from 'expo-image'
import { Stack, useLocalSearchParams } from 'expo-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { img, usd } from '@/lib/format'
import type { Collection, Pool } from '@/lib/types'
import { Card, ErrorBox, Loading, Muted, Pill, T } from '@/components/ui'
import { PHASE, Progress, coverOf } from '@/features/collections'
import { MintPanel } from '@/features/mint'
import { C } from '@/constants/theme'
import { CollectionMarket } from '@/features/collection-market'

// One collection: its details, minting (signed in the phone's wallet) and a preview of what's inside.

type Data = { collection: Collection; preview: { image: string | null; name: string }[]; pool: Pool }

export default function CollectionScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const qc = useQueryClient()
  const q = useQuery({
    queryKey: ['collection', slug],
    queryFn: () => api<Data>(`/api/c/${encodeURIComponent(String(slug))}`, { auth: false }),
  })
  const c = q.data?.collection
  if (q.isLoading) return <Loading label="Opening the collection" />
  if (q.error || !c) {
    return (
      <View style={{ padding: 16 }}>
        <ErrorBox message={q.error ? (q.error as Error).message : 'Collection not found'} onRetry={() => q.refetch()} />
      </View>
    )
  }
  const phase = c.external ? { label: 'Marketplace', tint: C.lilacSoft } : (PHASE[c.phase] ?? PHASE.setup)
  const banner = img(c.banner) ?? coverOf(c)

  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}
      refreshControl={
        <RefreshControl
          refreshing={q.isRefetching}
          onRefresh={() =>
            void Promise.all([
              q.refetch(),
              qc.invalidateQueries({ queryKey: ['c-market', slug] }),
              qc.invalidateQueries({ queryKey: ['auctions'] }),
            ])
          }
          tintColor={C.pinkDeep}
          colors={[C.pinkDeep]}
        />
      }
    >
      <Stack.Screen options={{ title: c.name }} />
      <Card style={{ padding: 10, gap: 12 }}>
        <Image
          source={banner ? { uri: banner } : undefined}
          style={{ width: '100%', height: 170, borderRadius: 16, backgroundColor: C.lilacSoft }}
          contentFit="cover"
        />
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingHorizontal: 4 }}>
          <Image
            source={coverOf(c) ? { uri: coverOf(c) } : undefined}
            style={{
              width: 64,
              height: 64,
              borderRadius: 16,
              borderWidth: 2.5,
              borderColor: C.ink,
              backgroundColor: C.pinkSoft,
            }}
          />
          <View style={{ flex: 1, gap: 6 }}>
            <T w="bold" style={{ fontSize: 22 }} numberOfLines={2}>
              {c.name}
            </T>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              <Pill tint={phase.tint}>{phase.label}</Pill>
              {c.verified ? <Pill tint={C.lilacSoft}>✔︎ Verified</Pill> : null}
              {c.hidden ? <Pill tint={C.yellow}>Hidden until reveal</Pill> : null}
            </View>
          </View>
        </View>
        <View style={{ paddingHorizontal: 4, gap: 10, paddingBottom: 4 }}>
          {!c.external ? (
            <>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Muted>{c.pricing === 'curve' ? 'Price now' : 'Price'}</Muted>
                <T w="bold">{q.data?.pool ? usd(q.data.pool.buyUsd) : c.priceUsd ? usd(c.priceUsd) : 'Free'}</T>
              </View>
              <Progress c={c} />
            </>
          ) : null}
          {c.description ? <T style={{ color: C.muted }}>{c.description}</T> : null}
          {c.royaltyPct ? <Muted>{c.royaltyPct}% of every resale goes to the creator.</Muted> : null}
        </View>
      </Card>

      {c.status === 'LIVE' ? <MintPanel c={c} pool={q.data?.pool ?? null} /> : null}

      {q.data?.preview?.length ? (
        <Card style={{ gap: 10 }}>
          <T w="bold" style={{ fontSize: 20 }}>
            Inside
          </T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {q.data.preview.slice(0, 9).map((n, i) => (
              <View key={i} style={{ width: '31.5%', gap: 4 }}>
                <Image
                  source={img(n.image) ? { uri: img(n.image) } : undefined}
                  style={{
                    width: '100%',
                    aspectRatio: 1,
                    borderRadius: 12,
                    borderWidth: 2,
                    borderColor: C.ink,
                    backgroundColor: C.pinkSoft,
                  }}
                  contentFit="cover"
                />
                <Muted numberOfLines={1} style={{ fontSize: 11 }}>
                  {n.name}
                </Muted>
              </View>
            ))}
          </View>
        </Card>
      ) : null}

      <CollectionMarket c={c} />
    </ScrollView>
  )
}
