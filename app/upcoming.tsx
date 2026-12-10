import { FlatList, RefreshControl, View } from 'react-native'
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import * as Haptics from 'expo-haptics'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'
import { useNeedSignIn } from '@/lib/need'
import type { Collection } from '@/lib/types'
import { Button, ErrorBox, Loading, Muted, T } from '@/components/ui'
import { CollectionCard } from '@/features/collections'
import { timeLeft, useNow } from '@/features/auction'
import { C } from '@/constants/theme'

// Upcoming mints, soonest first, with "remind me" (a notification and an email when it goes live).

type Item = Collection & { startsAt: string; nextPhase: string; reminder?: boolean }
type Page = { items: Item[]; page: number; pages: number }

export default function Upcoming() {
  const { user } = useSession()
  const need = useNeedSignIn()
  const qc = useQueryClient()
  const now = useNow()
  const q = useInfiniteQuery({
    queryKey: ['upcoming', user?.wallet],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => api<Page>(`/api/upcoming?page=${pageParam}`, { auth: Boolean(user?.wallet) }),
    getNextPageParam: (p) => (p.page < p.pages ? p.page + 1 : undefined),
  })
  const rows = (q.data?.pages ?? []).flatMap((p) => p.items)
  const remind = async (c: Item) => {
    await api('/api/reminders', { body: { collectionId: c.id, on: !c.reminder } })
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined)
    await qc.invalidateQueries({ queryKey: ['upcoming'] })
  }
  return (
    <FlatList
      data={rows}
      keyExtractor={(c) => c.id}
      contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 32 }}
      ListHeaderComponent={<Muted style={{ fontSize: 14 }}>Mints starting soon. Set a reminder and we&apos;ll tell you the moment it goes live.</Muted>}
      renderItem={({ item }) => (
        <View style={{ gap: 8 }}>
          <CollectionCard c={item} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <T w="semibold">{item.nextPhase || 'Mint'} starts in {timeLeft(item.startsAt, now)}</T>
              <Muted>{new Date(item.startsAt).toLocaleString()}</Muted>
            </View>
            <Button small kind={item.reminder ? 'mint' : 'ghost'} title={item.reminder ? '🔔 Reminder on' : '🔔 Remind me'} onPress={() => need(() => remind(item))} />
          </View>
        </View>
      )}
      onEndReachedThreshold={0.5}
      onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()}
      refreshControl={<RefreshControl refreshing={q.isRefetching && !q.isFetchingNextPage} onRefresh={() => void q.refetch()} tintColor={C.pinkDeep} colors={[C.pinkDeep]} />}
      ListEmptyComponent={q.isLoading ? <Loading /> : q.error ? <ErrorBox message={(q.error as Error).message} onRetry={() => q.refetch()} /> : <Muted style={{ textAlign: 'center', padding: 24 }}>No upcoming mints right now.</Muted>}
      ListFooterComponent={q.isFetchingNextPage ? <Loading /> : undefined}
    />
  )
}
