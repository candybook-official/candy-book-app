import { FlatList, Pressable, RefreshControl, ScrollView, View } from 'react-native'
import { router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useInfiniteQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Collection } from '@/lib/types'
import { CollectionCard } from '@/features/collections'
import { ErrorBox, Loading, Muted, T } from '@/components/ui'
import { Wordmark } from '@/components/brand'
import { TopBar } from '@/components/top-bar'
import { C } from '@/constants/theme'

// Explore: featured drops first, then every collection launched on Candybook, a page at a time.

type Page = { featured: Collection[]; collections: Collection[]; page: number; pages: number }
const LIMIT = 20

export default function Explore() {
  const q = useInfiniteQuery({
    queryKey: ['explore'],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => api<Page>(`/api/explore?flat=1&page=${pageParam}&limit=${LIMIT}`, { auth: false }),
    getNextPageParam: (last) => (last.page < last.pages ? last.page + 1 : undefined),
  })
  // flat=1 already puts featured drops first; keep each collection once.
  const seen = new Set<string>()
  const rows = (q.data?.pages ?? [])
    .flatMap((p) => [...p.featured, ...p.collections])
    .filter((c) => !seen.has(c.id) && seen.add(c.id))

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top']}>
      <FlatList
        data={rows}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 32 }}
        ListHeaderComponent={
          <View style={{ gap: 6, marginBottom: 4 }}>
            <Wordmark size={22} />
            <View style={{ marginTop: 8 }}>
              <TopBar title="Explore" sub="Mint the newest drops on Solana, paid in $CANDYBOOK." />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 8 }}>
              {(
                [
                  ['⏰ Upcoming', '/upcoming'],
                  ['🎟️ Raffles', '/raffles'],
                  ['🏆 Leaderboard', '/leaderboard'],
                  ['🔥 Burn', '/burn'],
                ] as const
              ).map(([label, href]) => (
                <Pressable
                  key={href}
                  accessibilityRole="link"
                  onPress={() => router.push(href)}
                  style={({ pressed }) => ({ paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 2, borderColor: C.ink, backgroundColor: pressed ? C.pinkSoft : C.surface })}
                >
                  <T w="semibold">{label}</T>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        }
        renderItem={({ item }) => <CollectionCard c={item} />}
        onEndReachedThreshold={0.5}
        onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()}
        refreshControl={
          <RefreshControl
            refreshing={q.isRefetching && !q.isFetchingNextPage}
            onRefresh={() => void q.refetch()}
            tintColor={C.pinkDeep}
            colors={[C.pinkDeep]}
          />
        }
        ListEmptyComponent={
          q.isLoading ? (
            <Loading label="Loading collections" />
          ) : q.error ? (
            <ErrorBox message={(q.error as Error).message} onRetry={() => q.refetch()} />
          ) : (
            <Muted>No collections yet.</Muted>
          )
        }
        ListFooterComponent={q.isFetchingNextPage ? <Loading /> : undefined}
      />
    </SafeAreaView>
  )
}
