import { View } from 'react-native'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useSession } from '@/lib/session'
import { short } from '@/lib/format'
import { openWeb } from '@/lib/links'
import { Button, Card, Muted, SectionTitle, T } from '@/components/ui'
import { LinkRow, Screen } from '@/components/kit'
import { TopBar } from '@/components/top-bar'
import { C } from '@/constants/theme'

// More: your account and every other part of Candybook.

export default function More() {
  const { user } = useSession()
  return (
    <Screen top>
      <TopBar title="More" />
      {user?.wallet ? (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 52, height: 52, borderRadius: 26, borderWidth: 2.5, borderColor: C.ink, backgroundColor: C.pinkSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Image source={require('@/assets/images/splash-icon.png')} style={{ width: 44, height: 44 }} />
          </View>
          <View style={{ flex: 1 }}>
            <T w="bold" style={{ fontSize: 17 }} numberOfLines={1}>
              {user.x ? `@${user.x}` : short(user.wallet, 6)}
            </T>
            <Muted>Account, export wallet, emails, sign out</Muted>
          </View>
          <Button small kind="ghost" title="Open" onPress={() => router.push('/account')} />
        </Card>
      ) : (
        <Card style={{ gap: 10 }}>
          <T w="bold" style={{ fontSize: 18 }}>
            You&apos;re looking around
          </T>
          <Muted>Sign in to mint, trade, enter raffles and get notified.</Muted>
          <Button title="Sign in" onPress={() => router.push('/sign-in')} />
        </Card>
      )}

      <Card>
        <SectionTitle>Discover</SectionTitle>
        <LinkRow icon="🔍" title="Search" sub="Collections, people, addresses" onPress={() => router.push('/search')} />
        <LinkRow icon="⏰" title="Upcoming mints" sub="Set reminders for new drops" onPress={() => router.push('/upcoming')} />
        <LinkRow icon="🏆" title="Leaderboard" sub="Top collectors, traders, creators and points" onPress={() => router.push('/leaderboard')} />
        <LinkRow icon="🔥" title="Burn tracker" sub="Every fee burns $CANDYBOOK" onPress={() => router.push('/burn')} />
      </Card>

      <Card>
        <SectionTitle>You</SectionTitle>
        <LinkRow icon="🔔" title="Notifications" onPress={() => router.push(user?.wallet ? '/notifications' : '/sign-in')} />
        <LinkRow icon="🎟️" title="Start a raffle" onPress={() => router.push(user?.wallet ? '/raffle/new' : '/sign-in')} />
        {user?.wallet ? <LinkRow icon="🙂" title="My profile" onPress={() => router.push({ pathname: '/u/[wallet]', params: { wallet: user.wallet! } })} /> : null}
        {user?.wallet ? <LinkRow icon="⚙️" title="Account" sub="Export wallet, emails, sign out" onPress={() => router.push('/account')} /> : null}
      </Card>

      <Card>
        <SectionTitle>Help</SectionTitle>
        <LinkRow icon="📖" title="Docs" onPress={() => void openWeb('/docs')} />
        <LinkRow icon="📜" title="Terms" onPress={() => void openWeb('/terms')} />
        <LinkRow icon="🔒" title="Privacy" onPress={() => void openWeb('/privacy')} />
      </Card>
    </Screen>
  )
}
