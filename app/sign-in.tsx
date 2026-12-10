import { useEffect } from 'react'
import { ScrollView, View } from 'react-native'
import { router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useSession } from '@/lib/session'
import { Muted, T } from '@/components/ui'
import { Mark } from '@/components/brand'
import { SignInForm } from '@/features/sign-in-form'
import { C } from '@/constants/theme'

// Sign in from inside the app (when something needs an account); goes back once it's done.

export default function SignIn() {
  const { user } = useSession()
  useEffect(() => {
    if (user?.wallet && router.canGoBack()) router.back()
  }, [user])
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['bottom']}>
      <ScrollView contentContainerStyle={{ padding: 22, gap: 16 }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', gap: 10, marginTop: 6 }}>
          <Mark width={120} />
          <T w="bold" style={{ fontSize: 28, textAlign: 'center' }}>
            Sign in to Candybook
          </T>
          <Muted style={{ textAlign: 'center', fontSize: 14 }}>The same account as on candybook.fun. Signing in is free and sends nothing onchain.</Muted>
        </View>
        <SignInForm />
      </ScrollView>
    </SafeAreaView>
  )
}
