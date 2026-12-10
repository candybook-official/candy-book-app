import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import * as SplashScreen from 'expo-splash-screen'
import {
  useFonts,
  Fredoka_400Regular,
  Fredoka_500Medium,
  Fredoka_600SemiBold,
  Fredoka_700Bold,
} from '@expo-google-fonts/fredoka'
import { useEffect } from 'react'
import 'react-native-reanimated'
import { AppProviders } from '@/components/app-providers'
import { C, F } from '@/constants/theme'

SplashScreen.preventAutoHideAsync().catch(() => undefined)

export default function RootLayout() {
  const [loaded] = useFonts({ Fredoka_400Regular, Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold })
  useEffect(() => {
    if (loaded) SplashScreen.hideAsync().catch(() => undefined)
  }, [loaded])
  if (!loaded) return null
  return (
    <AppProviders>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: C.bg },
          headerShadowVisible: false,
          headerTintColor: C.ink,
          headerTitleStyle: { fontFamily: F.bold, fontSize: 20 },
          contentStyle: { backgroundColor: C.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="c/[slug]" options={{ title: '' }} />
        <Stack.Screen name="nft/[asset]" options={{ title: '' }} />
        <Stack.Screen name="sign-in" options={{ title: 'Sign in', presentation: 'modal' }} />
      </Stack>
      <StatusBar style="dark" />
    </AppProviders>
  )
}
