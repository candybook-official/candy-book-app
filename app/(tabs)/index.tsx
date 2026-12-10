import { FlatList, Pressable, RefreshControl, ScrollView, View } from 'react-native'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useInfiniteQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { usd } from '@/lib/format'
import type { Collection } from '@/lib/types'
import { CollectionCard, PHASE, Progress, coverOf } from '@/features/collections'
import { ErrorBox, Loading, Muted, Pill, SectionTitle, T } from '@/components/ui'
import { TopBar } from '@/components/top-bar'
import { C } from '@/constants/theme'

// Explore: quick links, the featured drops (swipe through), then every collection, a page at a time.

type Page = { featured: Collection[]; collections: Collection[]; page: number; pages: number }
const LIMIT = 20
const LINKS = [
  ['⏰ Upcoming', '/upcoming'],
  ['🏆 Leaderboard', '/leaderboard'],
  ['🔥 Burn', '/burn'],
  ['🔔 Notifications', '/notifications'],
] as const

function FeaturedCard({ c }: { c: Collection }) {
  const phase = c.external ? { label: 'Marketplace', tint: C.lilacSoft } : (PHASE[c.phase] ?? PHASE.setup)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={c.name}
      onPress={() => router.push({ pathname: '/c/[slug]', params: { slug: c.slug } })}
      style={({ pressed }) => ({
        width: 270,
        borderRadius: 24,
        borderWidth: 2.5,
        borderBottomWidth: pressed ? 2.5 : 5,
        borderColor: C.ink,
        backgroundColor: C.surface,
        padding: 8,
        gap: 8,
        transform: [{ translateY: pressed ? 2 : 0 }],
      })}
    >
      <Image source={coverOf(c) ? { uri: coverOf(c) } : undefined} style={{ width: '100%', aspectRatio: 1.35, borderRadius: 18, backgroundColor: C.pinkSoft }} contentFit="cover" transition={150} />
      <View style={{ paddingHorizontal: 4, paddingBottom: 4, gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <T w="bold" style={{ fontSize: 17, flexShrink: 1 }} numberOfLines={1}>
            {c.name}
          </T>
          {c.verified ? <T style={{ color: '#4C8DFF' }}>✔︎</T> : null}
          <View style={{ flex: 1 }} />
          <Pill tint={phase.tint}>{phase.label}</Pill>
        </View>
        {!c.external ? (
          <>
            <Muted>{c.priceUsd ? `${c.pricing === 'curve' ? 'From ' : ''}${usd(c.priceUsd)}` : 'Free mint'}</Muted>
            <Progress c={c} />
          </>
        ) : null}
      </View>
    </Pressable>
  )
}

export default function Explore() {
  const q = useInfiniteQuery({
    queryKey: ['explore'],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => api<Page>(`/api/explore?page=${pageParam}&limit=${LIMIT}`, { auth: false }),
    getNextPageParam: (last) => (last.page < last.pages ? last.page + 1 : undefined),
  })
  const featured = q.data?.pages[0]?.featured ?? []
  const seen = new Set<string>(featured.map((c) => c.id))
  const rows = (q.data?.pages ?? []).flatMap((p) => p.collections).filter((c) => !seen.has(c.id) && seen.add(c.id))

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top']}>
      <FlatList
        data={rows}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 24 }}
        ListHeaderComponent={
          <View style={{ gap: 12, marginBottom: 4 }}>
            <TopBar title="Explore" sub="Mint the newest drops on Solana, paid in $CANDYBOOK." />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
              {LINKS.map(([label, href]) => (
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
            {featured.length ? (
              <View style={{ gap: 10 }}>
                <SectionTitle>⭐ Featured</SectionTitle>
                <FlatList
                  horizontal
                  data={featured}
                  keyExtractor={(c) => `f-${c.id}`}
                  renderItem={({ item }) => <FeaturedCard c={item} />}
                  showsHorizontalScrollIndicator={false}
                  style={{ marginHorizontal: -16 }}
                  contentContainerStyle={{ gap: 12, paddingHorizontal: 16, paddingBottom: 4 }}
                  snapToInterval={282}
                  decelerationRate="fast"
                />
              </View>
            ) : null}
            {rows.length ? <SectionTitle>All collections</SectionTitle> : null}
          </View>
        }
        renderItem={({ item }) => <CollectionCard c={item} />}
        onEndReachedThreshold={0.5}
        onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()}
        refreshControl={<RefreshControl refreshing={q.isRefetching && !q.isFetchingNextPage} onRefresh={() => void q.refetch()} tintColor={C.pinkDeep} colors={[C.pinkDeep]} />}
        ListEmptyComponent={
          q.isLoading ? (
            <Loading label="Loading collections" />
          ) : q.error ? (
            <ErrorBox message={(q.error as Error).message} onRetry={() => q.refetch()} />
          ) : featured.length ? undefined : (
            <Muted style={{ textAlign: 'center', padding: 24 }}>No collections yet.</Muted>
          )
        }
        ListFooterComponent={q.isFetchingNextPage ? <Loading /> : undefined}
      />
    </SafeAreaView>
  )
}
