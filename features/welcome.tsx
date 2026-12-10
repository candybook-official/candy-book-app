import { Pressable, ScrollView, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Muted, T } from '@/components/ui'
import { Mark } from '@/components/brand'
import { SignInForm } from '@/features/sign-in-form'
import { C } from '@/constants/theme'

// What a signed-out visitor sees when the app opens: sign in, or look around first.

export function Welcome({ onBrowse }: { onBrowse: () => void }) {
  return (
    <LinearGradient colors={['#FFE1EF', '#EDE6FF', '#D4F7EA']} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 22, gap: 18, flexGrow: 1, justifyContent: 'center' }} keyboardShouldPersistTaps="handled">
          <View style={{ alignItems: 'center', gap: 12 }}>
            <Mark width={150} />
            <T w="bold" style={{ fontSize: 36, letterSpacing: -0.5 }}>
              candy<T w="bold" style={{ fontSize: 36, color: C.pinkDeep }}>book</T>
            </T>
            <T style={{ fontSize: 16, textAlign: 'center', color: C.muted }}>The sweetest NFT launchpad on Solana. Mint, trade, raffle and create, all paid in $CANDYBOOK.</T>
          </View>
          <SignInForm />
          <Pressable onPress={onBrowse} accessibilityRole="button" style={{ alignSelf: 'center', padding: 10 }}>
            <Muted style={{ fontSize: 15, textDecorationLine: 'underline' }}>Look around first</Muted>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  )
}
