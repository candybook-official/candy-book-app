import { Pressable, View } from 'react-native'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { Card, Muted, Pill, T } from '@/components/ui'
import { C } from '@/constants/theme'
import { img, usd } from '@/lib/format'
import type { Collection } from '@/lib/types'

// Collection cards and the small pieces shared by the list and the collection screen.

export const PHASE: Record<string, { label: string; tint: string }> = {
  live: { label: 'Minting', tint: C.mintSoft },
  upcoming: { label: 'Soon', tint: C.lilacSoft },
  ended: { label: 'Ended', tint: C.border },
  setup: { label: 'Soon', tint: C.lilacSoft },
}

/** The collection's picture: the hidden placeholder while a hidden mint isn't revealed yet. */
export const coverOf = (c: Collection) => img(c.hidden ? c.hiddenImage || c.image : c.image)

export function Progress({ c }: { c: Collection }) {
  const pct = c.supply ? Math.min(100, (c.minted / c.supply) * 100) : 0
  return (
    <View style={{ gap: 6 }}>
      <View
        style={{
          height: 12,
          borderRadius: 999,
          borderWidth: 2,
          borderColor: C.ink,
          backgroundColor: C.surface,
          overflow: 'hidden',
        }}
      >
        <View style={{ width: `${pct}%`, height: '100%', backgroundColor: C.pink }} />
      </View>
      <Muted>
        {c.minted.toLocaleString()} / {c.supply.toLocaleString()} minted
      </Muted>
    </View>
  )
}

export function CollectionCard({ c }: { c: Collection }) {
  const phase = c.external ? { label: 'Marketplace', tint: C.lilacSoft } : (PHASE[c.phase] ?? PHASE.setup)
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/c/[slug]', params: { slug: c.slug } })}
      style={({ pressed }) => ({ transform: [{ translateY: pressed ? 2 : 0 }] })}
    >
      <Card style={{ padding: 10, gap: 10 }}>
        <Image
          source={coverOf(c) ? { uri: coverOf(c) } : undefined}
          style={{ width: '100%', aspectRatio: 1.6, borderRadius: 16, backgroundColor: C.pinkSoft }}
          contentFit="cover"
          transition={150}
        />
        <View style={{ paddingHorizontal: 4, gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <T w="bold" style={{ fontSize: 19, flexShrink: 1 }} numberOfLines={1}>
              {c.name}
            </T>
            {c.verified ? <T style={{ color: '#4C8DFF', fontSize: 16 }}>✔︎</T> : null}
            <View style={{ flex: 1 }} />
            <Pill tint={phase.tint}>{phase.label}</Pill>
          </View>
          {!c.external ? (
            <>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Muted>{c.pricing === 'curve' ? 'From' : 'Price'}</Muted>
                <T w="semibold">{c.priceUsd ? usd(c.priceUsd) : 'Free'}</T>
              </View>
              <Progress c={c} />
            </>
          ) : null}
        </View>
      </Card>
    </Pressable>
  )
}
