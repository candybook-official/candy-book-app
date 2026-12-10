import { PropsWithChildren, ReactNode, useState } from 'react'
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, Text, TextProps, View, ViewStyle } from 'react-native'
import * as Haptics from 'expo-haptics'
import { C, F, R } from '@/constants/theme'

// Candy-style building blocks: chunky outlined cards and buttons with a drop shadow, Fredoka type.

export function T({ style, w = 'regular', ...p }: TextProps & { w?: keyof typeof F }) {
  return <Text {...p} style={[{ fontFamily: F[w], color: C.ink, fontSize: 15 }, style]} />
}

export function Muted({ style, ...p }: TextProps) {
  return <T {...p} style={[{ color: C.muted, fontSize: 13 }, style]} />
}

export function Card({ children, style, tint }: PropsWithChildren<{ style?: StyleProp<ViewStyle>; tint?: string }>) {
  return <View style={[s.card, tint ? { backgroundColor: tint } : null, style]}>{children}</View>
}

type BtnKind = 'primary' | 'ghost' | 'mint' | 'lilac'
export function Button({
  title,
  onPress,
  kind = 'primary',
  disabled,
  icon,
  style,
  small,
}: {
  title: string
  onPress: () => unknown | Promise<unknown>
  kind?: BtnKind
  disabled?: boolean
  icon?: ReactNode
  style?: StyleProp<ViewStyle>
  small?: boolean
}) {
  const [busy, setBusy] = useState(false)
  const bg = { primary: C.pink, ghost: C.surface, mint: C.mint, lilac: C.lilac }[kind]
  const off = disabled || busy
  return (
    <Pressable
      accessibilityRole="button"
      disabled={off}
      onPress={async () => {
        Haptics.selectionAsync().catch(() => undefined)
        setBusy(true)
        try {
          await onPress()
        } finally {
          setBusy(false)
        }
      }}
      style={({ pressed }) => [
        s.btn,
        small && s.btnSmall,
        { backgroundColor: bg, opacity: off ? 0.55 : 1, transform: [{ translateY: pressed ? 3 : 0 }] },
        pressed ? { shadowOffset: { width: 0, height: 1 } } : null,
        style,
      ]}
    >
      {busy ? <ActivityIndicator color={C.ink} /> : icon}
      <T w="bold" style={{ fontSize: small ? 14 : 17 }}>
        {title}
      </T>
    </Pressable>
  )
}

/** Plain text (or text pieces like `@{handle}`) that must sit inside a <Text>. */
const isText = (c: ReactNode): boolean =>
  typeof c === 'string' || typeof c === 'number' || (Array.isArray(c) && c.length > 0 && c.every((x) => typeof x === 'string' || typeof x === 'number'))

export function Pill({
  children,
  tint = C.pinkSoft,
  style,
}: PropsWithChildren<{ tint?: string; style?: StyleProp<ViewStyle> }>) {
  return (
    <View style={[s.pill, { backgroundColor: tint }, style]}>
      {isText(children) ? (
        <T w="semibold" style={{ fontSize: 12 }}>
          {children}
        </T>
      ) : (
        children
      )}
    </View>
  )
}

export function Loading({ label }: { label?: string }) {
  return (
    <View style={{ padding: 32, alignItems: 'center', gap: 10 }}>
      <ActivityIndicator color={C.pinkDeep} size="large" />
      {label ? <Muted>{label}</Muted> : null}
    </View>
  )
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Card tint={C.pinkSoft} style={{ gap: 10 }}>
      <T w="semibold">{message}</T>
      {onRetry ? <Button small kind="ghost" title="Try again" onPress={onRetry} /> : null}
    </Card>
  )
}

export function SectionTitle({ children, right }: PropsWithChildren<{ right?: ReactNode }>) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 }}>
      <T w="bold" style={{ fontSize: 20 }}>
        {children}
      </T>
      {right}
    </View>
  )
}

export const s = StyleSheet.create({
  card: {
    backgroundColor: C.surface,
    borderRadius: R.l,
    borderWidth: 2.5,
    borderColor: C.ink,
    padding: 16,
    shadowColor: C.ink,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 0,
    // Android has no hard shadows: a bottom border stands in for it
    borderBottomWidth: 5,
  },
  btn: {
    minHeight: 52,
    paddingHorizontal: 20,
    borderRadius: R.pill,
    borderWidth: 2.5,
    borderBottomWidth: 5,
    borderColor: C.ink,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnSmall: { minHeight: 40, paddingHorizontal: 14, borderBottomWidth: 4 },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: R.pill,
    borderWidth: 1.5,
    borderColor: C.ink,
    alignSelf: 'flex-start',
  },
})
