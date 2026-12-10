import { FlatList, Pressable, RefreshControl, View } from 'react-native'
import { Image } from 'expo-image'
import { Stack, router } from 'expo-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'
import { img } from '@/lib/format'
import { openInApp } from '@/lib/links'
import { Button, ErrorBox, Loading, Muted, T } from '@/components/ui'
import { C } from '@/constants/theme'

// Notifications: sales, offers, auctions, raffles and mints. Tapping one opens it and marks it read.

type Item = { id: number; kind: string; count: number; title: string; body: string; url: string | null; image: string | null; read: boolean; at: string }

function ago(at: string) {
  const s = Math.max(0, (Date.now() - new Date(at).getTime()) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`
  return new Date(at).toLocaleDateString()
}

export default function Notifications() {
  const { user } = useSession()
  const qc = useQueryClient()
  const q = useQuery({
    queryKey: ['notifications', user?.wallet],
    enabled: Boolean(user?.wallet),
    queryFn: () => api<{ unread: number; items: Item[] }>('/api/notifications'),
  })
  const markRead = async (ids?: number[]) => {
    await api('/api/notifications', { body: ids ? { ids } : {} }).catch(() => undefined)
    qc.invalidateQueries({ queryKey: ['notifications'] })
  }
  if (!user?.wallet) {
    return (
      <View style={{ padding: 20, gap: 12 }}>
        <Muted style={{ textAlign: 'center' }}>Sign in to see your notifications.</Muted>
        <Button title="Sign in" onPress={() => router.push('/sign-in')} />
      </View>
    )
  }
  const items = q.data?.items ?? []
  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () =>
            q.data?.unread ? (
              <Pressable onPress={() => void markRead()} accessibilityRole="button" hitSlop={8}>
                <T w="semibold" style={{ color: C.pinkDeep }}>
                  Mark all read
                </T>
              </Pressable>
            ) : null,
        }}
      />
      <FlatList
        data={items}
        keyExtractor={(n) => String(n.id)}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={C.pinkDeep} colors={[C.pinkDeep]} />}
        renderItem={({ item: n }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              if (!n.read) void markRead([n.id])
              if (n.url) openInApp(n.url)
            }}
            style={({ pressed }) => ({
              flexDirection: 'row',
              gap: 12,
              padding: 12,
              borderRadius: 18,
              borderWidth: 2,
              borderColor: n.read ? C.border : C.ink,
              backgroundColor: n.read ? C.surface : C.pinkSoft,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <View style={{ width: 52, height: 52, borderRadius: 12, overflow: 'hidden', backgroundColor: C.lilacSoft, alignItems: 'center', justifyContent: 'center' }}>
              {n.image ? <Image source={{ uri: img(n.image)! }} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : <T style={{ fontSize: 24 }}>🔔</T>}
            </View>
            <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
              <T w="bold" numberOfLines={2}>
                {n.title}
              </T>
              {n.body ? <Muted numberOfLines={3}>{n.body}</Muted> : null}
              <Muted style={{ fontSize: 12 }}>{ago(n.at)}</Muted>
            </View>
            {!n.read ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: C.pinkDeep, marginTop: 4 }} /> : null}
          </Pressable>
        )}
        ListEmptyComponent={
          q.isLoading ? (
            <Loading />
          ) : q.error ? (
            <ErrorBox message={(q.error as Error).message} onRetry={() => q.refetch()} />
          ) : (
            <View style={{ alignItems: 'center', padding: 30, gap: 8 }}>
              <T style={{ fontSize: 44 }}>🔕</T>
              <Muted style={{ textAlign: 'center' }}>Nothing yet. Sales, offers, outbids, raffle wins and mint reminders show up here.</Muted>
            </View>
          )
        }
      />
    </>
  )
}
