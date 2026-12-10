import { PropsWithChildren, ReactNode } from 'react'
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import * as Haptics from 'expo-haptics'
import { Muted, T } from '@/components/ui'
import { C, F } from '@/constants/theme'
import { img, short, usd } from '@/lib/format'

// More building blocks: inputs, segmented choices, a bottom sheet, small NFT tiles and stats.

export function Field({
  label,
  note,
  prefix,
  style,
  ...p
}: TextInputProps & { label?: string; note?: ReactNode; prefix?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ gap: 6 }, style]}>
      {label ? <T w="semibold">{label}</T> : null}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          minHeight: 52,
          borderRadius: 18,
          borderWidth: 2.5,
          borderColor: C.ink,
          backgroundColor: C.surface,
          paddingHorizontal: 14,
          gap: 6,
        }}
      >
        {prefix ? (
          <T w="bold" style={{ fontSize: 18 }}>
            {prefix}
          </T>
        ) : null}
        <TextInput
          placeholderTextColor={C.muted}
          {...p}
          style={{ flex: 1, minWidth: 0, fontFamily: F.semibold, fontSize: 18, color: C.ink, paddingVertical: 10 }}
        />
      </View>
      {typeof note === 'string' ? <Muted>{note}</Muted> : note}
    </View>
  )
}

/** A row of choices, one picked. */
export function Segmented<V extends string | number>({
  options,
  value,
  onChange,
  style,
}: {
  options: [V, string][]
  value: V
  onChange: (v: V) => void
  style?: StyleProp<ViewStyle>
}) {
  return (
    <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, style]} accessibilityRole="radiogroup">
      {options.map(([v, label]) => {
        const on = v === value
        return (
          <Pressable
            key={String(v)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => {
              Haptics.selectionAsync().catch(() => undefined)
              onChange(v)
            }}
            style={{
              flexGrow: 1,
              minWidth: 70,
              alignItems: 'center',
              paddingVertical: 10,
              paddingHorizontal: 12,
              borderRadius: 999,
              borderWidth: 2,
              borderColor: on ? C.ink : C.border,
              backgroundColor: on ? C.pinkSoft : C.surface,
            }}
          >
            <T w={on ? 'bold' : 'medium'} style={{ fontSize: 14 }}>
              {label}
            </T>
          </Pressable>
        )
      })}
    </View>
  )
}

/** A sheet from the bottom of the screen (dialogs stay inside the app). */
export function Sheet({ title, onClose, children }: PropsWithChildren<{ title: string; onClose: () => void }>) {
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable
        style={{ flex: 1, backgroundColor: 'rgba(30,21,48,0.45)' }}
        onPress={onClose}
        accessibilityLabel="Close"
      />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ maxHeight: '90%' }}>
        <View
          style={{
            backgroundColor: C.bg,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            borderWidth: 2.5,
            borderBottomWidth: 0,
            borderColor: C.ink,
          }}
        >
          <SafeAreaView edges={['bottom']}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 20,
                paddingTop: 18,
                paddingBottom: 6,
                gap: 12,
              }}
            >
              <T w="bold" style={{ fontSize: 21, flex: 1 }} numberOfLines={2}>
                {title}
              </T>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Close"
                hitSlop={12}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  borderWidth: 2,
                  borderColor: C.ink,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: C.surface,
                }}
              >
                <T w="bold">✕</T>
              </Pressable>
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ padding: 20, paddingTop: 10, gap: 14 }}
            >
              {children}
            </ScrollView>
          </SafeAreaView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

/** A tappable NFT picture with its name and an optional price (opens the NFT's page). */
export function NftTile({
  asset,
  name,
  image,
  price,
  sub,
  width = '31.5%',
  onPress,
}: {
  asset: string
  name?: string | null
  image?: string | null
  price?: number | null
  sub?: string
  width?: any
  onPress?: () => void
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name || short(asset)}
      onPress={onPress ?? (() => router.push({ pathname: '/nft/[asset]', params: { asset } }))}
      style={({ pressed }) => ({ width, gap: 4, transform: [{ translateY: pressed ? 2 : 0 }] })}
    >
      <Image
        source={img(image) ? { uri: img(image) } : undefined}
        style={{
          width: '100%',
          aspectRatio: 1,
          borderRadius: 14,
          borderWidth: 2,
          borderColor: C.ink,
          backgroundColor: C.pinkSoft,
        }}
        contentFit="cover"
        transition={120}
      />
      <Muted numberOfLines={1} style={{ fontSize: 12 }}>
        {name || short(asset)}
      </Muted>
      {price != null ? (
        <T w="bold" style={{ fontSize: 14, marginTop: -2 }}>
          {usd(price)}
        </T>
      ) : null}
      {sub ? (
        <Muted numberOfLines={1} style={{ fontSize: 11, marginTop: -2 }}>
          {sub}
        </Muted>
      ) : null}
    </Pressable>
  )
}

export function Grid({ children }: PropsWithChildren) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>
}

/** Small label + big value boxes in a row. */
export function Stats({ items }: { items: [string, string][] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {items.map(([k, v]) => (
        <View
          key={k}
          style={{
            flexGrow: 1,
            minWidth: '30%',
            padding: 10,
            borderRadius: 16,
            borderWidth: 2,
            borderColor: C.border,
            backgroundColor: C.bg,
            gap: 2,
          }}
        >
          <Muted style={{ fontSize: 12 }}>{k}</Muted>
          <T w="bold" style={{ fontSize: 17 }} numberOfLines={1} adjustsFontSizeToFit>
            {v}
          </T>
        </View>
      ))}
    </View>
  )
}

/** A link-style row (menus). */
export function LinkRow({
  title,
  sub,
  icon,
  onPress,
}: {
  title: string
  sub?: string
  icon?: string
  onPress: () => void
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 12,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      {icon ? <T style={{ fontSize: 22, width: 30, textAlign: 'center' }}>{icon}</T> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <T w="semibold" style={{ fontSize: 16 }}>
          {title}
        </T>
        {sub ? <Muted>{sub}</Muted> : null}
      </View>
      <T style={{ color: C.muted, fontSize: 18 }}>›</T>
    </Pressable>
  )
}

/** A screen: scrolls, safe area at the top when it has no header. */
export function Screen({ children, top = false, refresh }: PropsWithChildren<{ top?: boolean; refresh?: ReactNode }>) {
  const body = (
    <ScrollView
      contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}
      refreshControl={refresh as any}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  )
  return top ? (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top']}>
      {body}
    </SafeAreaView>
  ) : (
    <View style={{ flex: 1, backgroundColor: C.bg }}>{body}</View>
  )
}
