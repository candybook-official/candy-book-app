import { Tabs } from 'expo-router'
import { Text } from 'react-native'
import { C, F } from '@/constants/theme'

// Bottom tabs. More arrive with each part of the app (marketplace, raffles, create).
const icon = (glyph: string) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.55 }}>{glyph}</Text>
  }

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.ink,
        tabBarInactiveTintColor: C.muted,
        tabBarLabelStyle: { fontFamily: F.semibold, fontSize: 12 },
        tabBarStyle: {
          backgroundColor: C.surface,
          borderTopColor: C.ink,
          borderTopWidth: 2.5,
          height: 64,
          paddingTop: 6,
        },
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Explore', tabBarIcon: icon('🍬') }} />
      <Tabs.Screen name="market" options={{ title: 'Market', tabBarIcon: icon('🛍️') }} />
      <Tabs.Screen name="wallet" options={{ title: 'Wallet', tabBarIcon: icon('👛') }} />
    </Tabs>
  )
}
