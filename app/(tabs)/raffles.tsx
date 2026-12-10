import { useState } from 'react'
import { FlatList, RefreshControl, View } from 'react-native'
import { router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useInfiniteQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'
import { useNeedSignIn } from '@/lib/need'
import { Button, ErrorBox, Loading, Muted, T } from '@/components/ui'
import { Segmented } from '@/components/kit'
import { TopBar } from '@/components/top-bar'
import { RaffleCard, type RaffleCardData } from '@/features/raffles'
import { C } from '@/constants/theme'

// Raffles: live, ended, yours and the ones you entered. Start one with an NFT, SOL or any token.

type Tab = 'live' | 'ended' | 'mine' | 'tickets'
type Sort = 'ending' | 'new' | 'popular' | 'price'
type Page = { raffles: RaffleCardData[]; page: number; pages: number }

export default function RafflesTab() {
  const { user } = useSession()
  const need = useNeedSignIn()
  const [tab, setTab] = useState<Tab>('live')
  const [sort, setSort] = useState<Sort>('ending')
  const mineTab = tab === 'mine' || tab === 'tickets'
  const q = useInfiniteQuery({
    queryKey: ['raffles', tab, sort, user?.wallet],
    enabled: !mineTab || Boolean(user?.wallet),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      api<Page>(`/api/raffles?tab=${tab}&sort=${sort}&page=${pageParam}`, { auth: mineTab || Boolean(user?.wallet) }),
    getNextPageParam: (p) => (p.page < p.pages ? p.page + 1 : undefined),
  })
  const rows = (q.data?.pages ?? []).flatMap((p) => p.raffles)

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top']}>
      <FlatList
        data={mineTab && !user?.wallet ? [] : rows}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
        ListHeaderComponent={
          <View style={{ gap: 14, marginBottom: 4 }}>
            <TopBar title="Raffles" sub="Win NFTs, SOL and tokens. Every draw is provably fair." />
            <Button title="Start a raffle" icon={<T style={{ fontSize: 16 }}>🎟️</T>} onPress={() => need(() => router.push('/raffle/new'))} />
            <Segmented
              options={[
                ['live', 'Live'],
                ['ended', 'Ended'],
                ['mine', 'Mine'],
                ['tickets', 'Entered'],
              ]}
              value={tab}
              onChange={setTab}
            />
            {tab === 'live' ? (
              <Segmented
                options={[
                  ['ending', 'Ending'],
                  ['new', 'New'],
                  ['popular', 'Popular'],
                  ['price', 'Cheapest'],
                ]}
                value={sort}
                onChange={setSort}
              />
            ) : null}
          </View>
        }
        renderItem={({ item }) => <RaffleCard r={item} />}
        onEndReachedThreshold={0.5}
        onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()}
        refreshControl={<RefreshControl refreshing={q.isRefetching && !q.isFetchingNextPage} onRefresh={() => void q.refetch()} tintColor={C.pinkDeep} colors={[C.pinkDeep]} />}
        ListEmptyComponent={
          mineTab && !user?.wallet ? (
            <View style={{ gap: 12, alignItems: 'center', padding: 20 }}>
              <Muted style={{ textAlign: 'center' }}>Sign in to see your raffles and tickets.</Muted>
              <Button small title="Sign in" onPress={() => router.push('/sign-in')} />
            </View>
          ) : q.isLoading ? (
            <Loading />
          ) : q.error ? (
            <ErrorBox message={(q.error as Error).message} onRetry={() => q.refetch()} />
          ) : (
            <Muted style={{ textAlign: 'center', padding: 24 }}>
              {tab === 'live' ? 'No live raffles right now. Start one!' : tab === 'ended' ? 'No ended raffles yet.' : tab === 'mine' ? "You haven't started a raffle yet." : "You haven't entered a raffle yet."}
            </Muted>
          )
        }
        ListFooterComponent={q.isFetchingNextPage ? <Loading /> : undefined}
      />
    </SafeAreaView>
  )
}
