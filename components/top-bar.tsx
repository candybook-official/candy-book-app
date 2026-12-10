import { Pressable, View } from 'react-native'
import { router } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'
import { Muted, T } from '@/components/ui'
import { C } from '@/constants/theme'

// The top of each tab: its name, a line under it, and search + notifications on the right.

function Round({ glyph, label, onPress, badge }: { glyph: string; label: string; onPress: () => void; badge?: number }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={6} style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 2.5, borderBottomWidth: 4, borderColor: C.ink, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' }}>
      <T style={{ fontSize: 18 }}>{glyph}</T>
      {badge ? (
        <View style={{ position: 'absolute', top: -6, right: -6, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: C.pinkDeep, borderWidth: 2, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
          <T w="bold" style={{ fontSize: 11, color: '#fff' }}>
            {badge > 99 ? '99+' : badge}
          </T>
        </View>
      ) : null}
    </Pressable>
  )
}

export function TopBar({ title, sub }: { title: string; sub?: string }) {
  const { user } = useSession()
  const n = useQuery({ queryKey: ['notifications', user?.wallet], enabled: Boolean(user?.wallet), refetchInterval: 60_000, queryFn: () => api<{ unread: number }>('/api/notifications') })
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <T w="bold" style={{ fontSize: 30, flex: 1 }} numberOfLines={1}>
          {title}
        </T>
        <Round glyph="🔍" label="Search" onPress={() => router.push('/search')} />
        <Round glyph="🔔" label="Notifications" badge={n.data?.unread} onPress={() => (user?.wallet ? router.push('/notifications') : router.push('/sign-in'))} />
      </View>
      {sub ? <Muted style={{ fontSize: 14 }}>{sub}</Muted> : null}
    </View>
  )
}
