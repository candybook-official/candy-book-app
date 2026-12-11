import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import * as SplashScreen from 'expo-splash-screen'
import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  useFonts,
  Fredoka_400Regular,
  Fredoka_500Medium,
  Fredoka_600SemiBold,
  Fredoka_700Bold,
} from '@expo-google-fonts/fredoka'
import { PropsWithChildren, useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import 'react-native-reanimated'
import { AppProviders } from '@/components/app-providers'
import { LoadScreen } from '@/components/load-screen'
import { Welcome } from '@/features/welcome'
import { useSession } from '@/lib/session'
import { C, F } from '@/constants/theme'

SplashScreen.preventAutoHideAsync().catch(() => undefined)

const BROWSE_KEY = 'candybook.browse'

/** Splash → loading screen → sign-in (or "look around first") → the app.
 *  The app stays mounted underneath so links and sign-in redirects always have somewhere to land. */
function Gate({ children }: PropsWithChildren) {
  const { ready, user } = useSession()
  const [browse, setBrowse] = useState<boolean | null>(null)
  useEffect(() => {
    AsyncStorage.getItem(BROWSE_KEY)
      .then((v) => setBrowse(v === '1'))
      .catch(() => setBrowse(false))
  }, [])
  // Once signed in, forget "look around first", so signing out brings the welcome screen back.
  useEffect(() => {
    if (!ready || !user) return
    AsyncStorage.removeItem(BROWSE_KEY).catch(() => undefined)
    void Promise.resolve().then(() => setBrowse(false))
  }, [ready, user])
  const cover =
    !ready || browse === null ? (
      <LoadScreen />
    ) : !user && !browse ? (
      <Welcome
        onBrowse={() => {
          setBrowse(true)
          AsyncStorage.setItem(BROWSE_KEY, '1').catch(() => undefined)
        }}
      />
    ) : null
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {children}
      {cover ? <View style={StyleSheet.absoluteFill}>{cover}</View> : null}
    </View>
  )
}

/** The status bar strip in Candybook pink (the app draws edge to edge, under the system bars). */
function StatusStrip() {
  const insets = useSafeAreaInsets()
  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top, backgroundColor: C.pink }}
    />
  )
}

function Screens() {
  const insets = useSafeAreaInsets()
  const title = (t: string) => ({ title: t })
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: C.bg },
        headerShadowVisible: false,
        headerTintColor: C.ink,
        headerTitleStyle: { fontFamily: F.bold, fontSize: 22 },
        headerTitleAlign: 'left',
        // No back arrow: the phone's back button / gesture goes back.
        headerBackVisible: false,
        headerLeft: () => null,
        // Pages end above the phone's navigation buttons.
        contentStyle: { backgroundColor: C.bg, paddingBottom: insets.bottom },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }} />
      <Stack.Screen name="c/[slug]" options={title('Collection')} />
      <Stack.Screen name="nft/[asset]" options={title('NFT')} />
      <Stack.Screen name="raffle/[id]" options={title('Raffle')} />
      <Stack.Screen name="raffle/new" options={title('New raffle')} />
      <Stack.Screen name="u/[wallet]" options={title('Profile')} />
      <Stack.Screen name="notifications" options={title('Notifications')} />
      <Stack.Screen name="search" options={title('Search')} />
      <Stack.Screen name="upcoming" options={title('Upcoming mints')} />
      <Stack.Screen name="leaderboard" options={title('Leaderboard')} />
      <Stack.Screen name="burn" options={title('Burn tracker')} />
      <Stack.Screen name="dashboard" options={title('Dashboard')} />
      <Stack.Screen name="watchlist" options={title('Watchlist')} />
      <Stack.Screen name="setup/[id]" options={title('Launch')} />
      <Stack.Screen name="manage/[id]" options={title('Manage')} />
      <Stack.Screen name="sign-in" options={{ title: 'Sign in', presentation: 'modal' }} />
    </Stack>
  )
}

export default function RootLayout() {
  const [loaded] = useFonts({ Fredoka_400Regular, Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold })
  useEffect(() => {
    if (loaded) SplashScreen.hideAsync().catch(() => undefined)
  }, [loaded])
  if (!loaded) return null
  return (
    <AppProviders>
      <Gate>
        <Screens />
      </Gate>
      <StatusStrip />
      <StatusBar style="dark" />
    </AppProviders>
  )
}
