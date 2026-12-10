import { useState } from 'react'
import { FlatList, RefreshControl, View } from 'react-native'
import { Image } from 'expo-image'
import { Stack, useLocalSearchParams } from 'expo-router'
import Clipboard from '@react-native-clipboard/clipboard'
import { useInfiniteQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'
import { img, short } from '@/lib/format'
import type { Collection } from '@/lib/types'
import { Button, ErrorBox, Loading, Muted, Pill, SectionTitle, T } from '@/components/ui'
import { Stats } from '@/components/kit'
import { CollectionCard } from '@/features/collections'
import { openWeb } from '@/lib/links'
import { C } from '@/constants/theme'

// A wallet's public profile: its X account and the collections it launched.

type Profile = {
  wallet: string
  verified: boolean
  handle: string | null
  name: string | null
  x: { handle: string; name: string | null; avatar: string | null; followers: number | null } | null
  joinedAt: string | null
  stats: { collections: number; minted: number }
  collections: Collection[]
  page: number
  pages: number
}

export default function ProfileScreen() {
  const { wallet } = useLocalSearchParams<{ wallet: string }>()
  const { user } = useSession()
  const [copied, setCopied] = useState(false)
  const q = useInfiniteQuery({
    queryKey: ['profile', wallet],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => api<Profile>(`/api/u/${encodeURIComponent(String(wallet))}?page=${pageParam}`, { auth: false }),
    getNextPageParam: (p) => (p.page < p.pages ? p.page + 1 : undefined),
  })
  const p = q.data?.pages[0]
  if (q.isLoading) return <Loading label="Opening the profile" />
  if (q.error || !p) {
    return (
      <View style={{ padding: 16 }}>
        <ErrorBox message={q.error ? (q.error as Error).message : 'Profile not found'} onRetry={() => q.refetch()} />
      </View>
    )
  }
  const cols = (q.data?.pages ?? []).flatMap((x) => x.collections)
  const me = user?.wallet === p.wallet
  const title = me ? 'You' : p.name || (p.handle ? `@${p.handle}` : short(p.wallet))
  return (
    <>
      <Stack.Screen options={{ title }} />
      <FlatList
        data={cols}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={C.pinkDeep} colors={[C.pinkDeep]} />}
        ListHeaderComponent={
          <View style={{ gap: 14 }}>
            <View style={{ alignItems: 'center', gap: 8 }}>
              <View style={{ width: 96, height: 96, borderRadius: 48, overflow: 'hidden', borderWidth: 3, borderColor: C.ink, backgroundColor: C.lilacSoft, alignItems: 'center', justifyContent: 'center' }}>
                {p.x?.avatar ? <Image source={{ uri: img(p.x.avatar)! }} style={{ width: '100%', height: '100%' }} /> : <T style={{ fontSize: 44 }}>🍬</T>}
              </View>
              <T w="bold" style={{ fontSize: 24, textAlign: 'center' }} numberOfLines={2}>
                {p.name || (p.handle ? `@${p.handle}` : short(p.wallet, 6))}
              </T>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
                {p.verified ? <Pill tint={C.mintSoft}>✓ Verified creator</Pill> : null}
                {p.handle ? <Pill tint={C.lilacSoft}>@{p.handle}</Pill> : null}
              </View>
              <Button
                kind="ghost"
                small
                title={copied ? 'Copied ✓' : short(p.wallet, 6)}
                onPress={() => {
                  Clipboard.setString(p.wallet)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 1500)
                }}
              />
              {p.handle ? <Button kind="ghost" small title="Open on X" onPress={() => void openWeb(`https://x.com/${p.handle}`)} /> : null}
            </View>
            <Stats
              items={[
                ['Collections', String(p.stats.collections)],
                ['Minted', p.stats.minted.toLocaleString('en-US')],
                ['Joined', p.joinedAt ? new Date(p.joinedAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : '–'],
              ]}
            />
            <SectionTitle>Collections</SectionTitle>
          </View>
        }
        renderItem={({ item }) => <CollectionCard c={item} />}
        ListEmptyComponent={<Muted style={{ textAlign: 'center', padding: 16 }}>{me ? "You haven't launched a collection yet." : 'No collections launched yet.'}</Muted>}
        onEndReachedThreshold={0.5}
        onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()}
        ListFooterComponent={q.isFetchingNextPage ? <Loading /> : undefined}
      />
    </>
  )
}
