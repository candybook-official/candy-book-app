import { Tabs } from 'expo-router'
import { Text } from 'react-native'
import { C, F } from '@/constants/theme'

// Bottom tabs. Everything else is under More.
const icon = (glyph: string) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.5, transform: [{ scale: focused ? 1.1 : 1 }] }}>{glyph}</Text>
  }

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.ink,
        tabBarInactiveTintColor: C.muted,
        tabBarLabelStyle: { fontFamily: F.semibold, fontSize: 12 },
        tabBarStyle: { backgroundColor: C.surface, borderTopColor: C.ink, borderTopWidth: 2.5, height: 66, paddingTop: 6 },
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Explore', tabBarIcon: icon('🍬') }} />
      <Tabs.Screen name="market" options={{ title: 'Market', tabBarIcon: icon('🛍️') }} />
      <Tabs.Screen name="raffles" options={{ title: 'Raffles', tabBarIcon: icon('🎟️') }} />
      <Tabs.Screen name="wallet" options={{ title: 'Wallet', tabBarIcon: icon('👛') }} />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarIcon: icon('☰') }} />
    </Tabs>
  )
}
