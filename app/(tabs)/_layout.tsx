import { Tabs } from 'expo-router'
import { Text } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { C, F } from '@/constants/theme'

// The bottom menu. It sits above the phone's navigation buttons.
const icon = (glyph: string) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Text style={{ fontSize: 21, opacity: focused ? 1 : 0.5, transform: [{ scale: focused ? 1.1 : 1 }] }}>{glyph}</Text>
  }

export default function TabsLayout() {
  const insets = useSafeAreaInsets()
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.ink,
        tabBarInactiveTintColor: C.muted,
        tabBarLabelStyle: { fontFamily: F.semibold, fontSize: 11 },
        tabBarItemStyle: { paddingHorizontal: 0 },
        tabBarStyle: {
          backgroundColor: C.surface,
          borderTopColor: C.ink,
          borderTopWidth: 2.5,
          height: 62 + insets.bottom,
          paddingTop: 6,
          paddingBottom: insets.bottom + 6,
        },
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Explore', tabBarIcon: icon('🍬') }} />
      <Tabs.Screen name="market" options={{ title: 'Market', tabBarIcon: icon('🛍️') }} />
      <Tabs.Screen name="raffles" options={{ title: 'Raffles', tabBarIcon: icon('🎟️') }} />
      <Tabs.Screen name="create" options={{ title: 'Create', tabBarIcon: icon('✨') }} />
      <Tabs.Screen name="dashboard" options={{ title: 'Dashboard', tabBarIcon: icon('📊') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: icon('👤') }} />
    </Tabs>
  )
}
