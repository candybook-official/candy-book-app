import { useEffect, useState } from 'react'
import { Animated, Easing, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { Mark } from '@/components/brand'
import { T } from '@/components/ui'
import { C } from '@/constants/theme'

// The loading screen right after the splash: the candy bounces and wiggles while the app gets ready.

export function LoadScreen({ label }: { label?: string }) {
  const [bounce] = useState(() => new Animated.Value(0))
  const [dots] = useState(() => new Animated.Value(0))
  useEffect(() => {
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(bounce, { toValue: 1, duration: 520, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(bounce, { toValue: 0, duration: 520, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]),
    )
    const b = Animated.loop(Animated.timing(dots, { toValue: 3, duration: 1200, easing: Easing.linear, useNativeDriver: true }))
    a.start()
    b.start()
    return () => {
      a.stop()
      b.stop()
    }
  }, [bounce, dots])
  const y = bounce.interpolate({ inputRange: [0, 1], outputRange: [0, -26] })
  const rotate = bounce.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['-6deg', '6deg', '-6deg'] })
  const squash = bounce.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0.92, 1, 1.04] })
  return (
    <LinearGradient colors={['#FFE1EF', '#EDE6FF', '#D4F7EA']} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 22 }}>
      <Animated.View style={{ transform: [{ translateY: y }, { rotate }, { scaleY: squash }] }}>
        <Mark width={170} />
      </Animated.View>
      <View style={{ width: 90, height: 10, borderRadius: 5, backgroundColor: 'rgba(58,33,64,0.12)', marginTop: -12 }} />
      <T w="bold" style={{ fontSize: 34, letterSpacing: -0.5 }}>
        candy<T w="bold" style={{ fontSize: 34, color: C.pinkDeep }}>book</T>
      </T>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {[0, 1, 2].map((i) => (
          <Animated.View
            key={i}
            style={{
              width: 10,
              height: 10,
              borderRadius: 5,
              backgroundColor: [C.pink, C.lilac, C.mint][i],
              borderWidth: 1.5,
              borderColor: C.ink,
              opacity: dots.interpolate({ inputRange: [0, i, i + 0.5, i + 1, 3], outputRange: [0.3, 0.3, 1, 0.3, 0.3], extrapolate: 'clamp' }),
            }}
          />
        ))}
      </View>
      {label ? <T style={{ color: C.muted }}>{label}</T> : null}
    </LinearGradient>
  )
}
