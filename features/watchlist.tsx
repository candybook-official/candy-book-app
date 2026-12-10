import { Pressable, View } from 'react-native'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'
import { img, usd } from '@/lib/format'
import { Button, Loading, Muted, T } from '@/components/ui'
import { NftTile, Stats } from '@/components/kit'
import { C } from '@/constants/theme'

// Your watchlist: starred collections with their floor, listings and the newest ones for sale.

type Item = {
  id: string
  slug: string
  name: string
  image: string | null
  verified: boolean
  external: boolean
  status: string
  supply: number | null
  minted: number
  floorUsd: number | null
  listed: number
  newToday: number
  minting: boolean
  mintUsd: number | null
  newest: { id: string; asset: string; name: string | null; image: string | null; usd: number }[]
}

export function Watchlist() {
  const { user } = useSession()
  const qc = useQueryClient()
  const q = useInfiniteQuery({
    queryKey: ['watchlist', user?.wallet],
    enabled: Boolean(user),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      api<{ items: Item[]; total: number; page: number; pages: number }>(`/api/watchlist?page=${pageParam}&limit=12`),
    getNextPageParam: (l) => (l.page < l.pages ? l.page + 1 : undefined),
  })
  const items = (q.data?.pages ?? []).flatMap((p) => p.items)
  if (q.isLoading) return <Loading label="Loading your watchlist" />
  if (!items.length) return <Muted>Nothing here yet. Open a collection and tap ☆ Watch to keep an eye on it.</Muted>
  const unwatch = async (id: string) => {
    await api('/api/watchlist', { body: { collectionId: id, watch: false } }).catch(() => undefined)
    qc.invalidateQueries({ queryKey: ['watchlist'] })
    qc.invalidateQueries({ queryKey: ['watch', id] })
  }
  return (
    <View style={{ gap: 14 }}>
      {items.map((c) => (
        <View
          key={c.id}
          style={{
            gap: 10,
            padding: 12,
            borderRadius: 20,
            borderWidth: 2,
            borderColor: C.ink,
            backgroundColor: C.surface,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Pressable
              onPress={() => router.push({ pathname: '/c/[slug]', params: { slug: c.slug } })}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}
            >
              <Image
                source={img(c.image) ? { uri: img(c.image) } : undefined}
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 12,
                  borderWidth: 2,
                  borderColor: C.ink,
                  backgroundColor: C.pinkSoft,
                }}
              />
              <View style={{ flex: 1 }}>
                <T w="bold" numberOfLines={1}>
                  {c.name}
                  {c.verified ? <T style={{ color: '#4C8DFF' }}> ✔︎</T> : null}
                </T>
                <Muted>
                  {c.minting
                    ? `Minting · ${c.minted.toLocaleString()} / ${c.supply?.toLocaleString() ?? '?'}`
                    : c.external
                      ? 'Third-party collection'
                      : c.status === 'LIVE'
                        ? 'Live'
                        : 'Mint ended'}
                </Muted>
              </View>
            </Pressable>
            <Pressable
              onPress={() => unwatch(c.id)}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${c.name} from your watchlist`}
              style={{
                width: 38,
                height: 38,
                borderRadius: 19,
                borderWidth: 2,
                borderColor: C.ink,
                backgroundColor: C.yellow,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <T w="bold">★</T>
            </Pressable>
          </View>
          <Stats
            items={[
              ['Floor', c.floorUsd != null ? usd(c.floorUsd) : '—'],
              [
                c.minting ? 'Mint price' : 'Listed',
                c.minting ? (c.mintUsd ? usd(c.mintUsd) : 'Free') : c.listed.toLocaleString(),
              ],
              ['New today', c.newToday.toLocaleString()],
            ]}
          />
          {c.newest.length ? (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {c.newest.map((l) => (
                <NftTile key={l.id} asset={l.asset} name={l.name} image={l.image} price={l.usd} width="23%" />
              ))}
            </View>
          ) : (
            <Muted>Nothing listed right now.</Muted>
          )}
        </View>
      ))}
      {q.hasNextPage ? (
        <Button
          small
          kind="ghost"
          title={q.isFetchingNextPage ? 'Loading…' : 'Show more'}
          onPress={() => q.fetchNextPage()}
        />
      ) : null}
    </View>
  )
}
