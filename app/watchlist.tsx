import { RefreshControl } from 'react-native'
import { router } from 'expo-router'
import { useQueryClient } from '@tanstack/react-query'
import { useSession } from '@/lib/session'
import { Button, Card, Muted } from '@/components/ui'
import { Screen } from '@/components/kit'
import { Watchlist } from '@/features/watchlist'
import { C } from '@/constants/theme'

// Your watchlist on its own page (Profile → More).

export default function WatchlistScreen() {
  const { user } = useSession()
  const qc = useQueryClient()
  if (!user?.wallet) {
    return (
      <Screen>
        <Card style={{ gap: 10 }}>
          <Muted>Sign in to keep a watchlist.</Muted>
          <Button title="Sign in" onPress={() => router.push('/sign-in')} />
        </Card>
      </Screen>
    )
  }
  return (
    <Screen
      refresh={
        <RefreshControl
          refreshing={false}
          onRefresh={() => void qc.invalidateQueries({ queryKey: ['watchlist'] })}
          tintColor={C.pinkDeep}
          colors={[C.pinkDeep]}
        />
      }
    >
      <Card>
        <Watchlist />
      </Card>
    </Screen>
  )
}
