import { useEffect, useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { img, usd } from '@/lib/format'
import { Button, Muted, T } from '@/components/ui'
import { Sheet } from '@/components/kit'
import type { TraitGroup } from '@/features/tx'
import { C, F } from '@/constants/theme'

// The pieces every list on a collection page shares: search, trait filter, dropdowns, pages and tiles.

export type Traits = Record<string, string[]>

/** `&trait=Type:Value` for each picked value. */
export const traitQuery = (t: Traits) =>
  Object.entries(t)
    .flatMap(([k, vs]) => vs.map((v) => `&trait=${encodeURIComponent(`${k}:${v}`)}`))
    .join('')

export function MiniSearch({
  value,
  onChange,
  placeholder = 'Search name or #',
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
}) {
  const [text, setText] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => text.trim() !== value && onChange(text.trim()), 350)
    return () => clearTimeout(t)
  }, [text, value, onChange])
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        minHeight: 44,
        borderRadius: 999,
        borderWidth: 2,
        borderColor: C.ink,
        backgroundColor: C.surface,
        paddingHorizontal: 12,
      }}
    >
      <T>🔍</T>
      <TextInput
        value={text}
        onChangeText={(v) => setText(v.slice(0, 64))}
        placeholder={placeholder}
        placeholderTextColor={C.muted}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        style={{ flex: 1, fontFamily: F.medium, fontSize: 15, color: C.ink, paddingVertical: 8 }}
      />
      {text ? (
        <Pressable onPress={() => setText('')} hitSlop={8} accessibilityLabel="Clear search">
          <T w="bold" style={{ color: C.muted }}>
            ✕
          </T>
        </Pressable>
      ) : null}
    </View>
  )
}

/** A small pill button that opens a list of choices. */
export function Dropdown<V extends string>({
  value,
  options,
  onChange,
  title,
}: {
  value: V
  options: [V, string][]
  onChange: (v: V) => void
  title: string
}) {
  const [open, setOpen] = useState(false)
  const label = options.find(([v]) => v === value)?.[1] ?? options[0]?.[1]
  return (
    <>
      <Pill onPress={() => setOpen(true)} label={`${label} ▾`} />
      {open ? (
        <Sheet title={title} onClose={() => setOpen(false)}>
          {options.map(([v, l]) => (
            <Pressable
              key={v}
              accessibilityRole="radio"
              accessibilityState={{ selected: v === value }}
              onPress={() => {
                onChange(v)
                setOpen(false)
              }}
              style={{
                padding: 14,
                borderRadius: 16,
                borderWidth: 2,
                borderColor: v === value ? C.ink : C.border,
                backgroundColor: v === value ? C.pinkSoft : C.surface,
              }}
            >
              <T w={v === value ? 'bold' : 'medium'}>{l}</T>
            </Pressable>
          ))}
        </Sheet>
      ) : null}
    </>
  )
}

/** The rounded pill button used in tool rows. */
export function Pill({
  label,
  onPress,
  on,
  tint,
}: {
  label: string
  onPress: () => void
  on?: boolean
  tint?: string
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 999,
        borderWidth: 2,
        borderColor: C.ink,
        backgroundColor: on ? C.yellow : (tint ?? (pressed ? C.pinkSoft : C.surface)),
      })}
    >
      <T w="semibold" style={{ fontSize: 13 }}>
        {label}
      </T>
    </Pressable>
  )
}

/** "Filter" with the trait picker in a sheet. */
export function FilterButton({
  traits,
  picked,
  onChange,
}: {
  traits: TraitGroup[]
  picked: Traits
  onChange: (t: Traits) => void
}) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<Traits>(picked)
  const [openTrait, setOpenTrait] = useState<string | null>(null)
  if (!traits.length) return null
  const n = Object.values(picked).reduce((s, v) => s + v.length, 0)
  const toggle = (t: string, v: string) =>
    setDraft((d) => {
      const cur = d[t] ?? []
      const vals = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]
      const next = { ...d }
      if (vals.length) next[t] = vals
      else delete next[t]
      return next
    })
  return (
    <>
      <Pill label={n ? `Filter (${n})` : 'Filter'} on={n > 0} onPress={() => (setDraft(picked), setOpen(true))} />
      {open ? (
        <Sheet title="Filter by traits" onClose={() => setOpen(false)}>
          {traits.map((g) => (
            <View
              key={g.trait}
              style={{
                borderWidth: 2,
                borderColor: draft[g.trait] ? C.ink : C.border,
                borderRadius: 16,
                backgroundColor: C.surface,
              }}
            >
              <Pressable
                onPress={() => setOpenTrait(openTrait === g.trait ? null : g.trait)}
                style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, padding: 12 }}
                accessibilityRole="button"
              >
                <T w="semibold">{g.trait}</T>
                <Muted numberOfLines={1} style={{ flexShrink: 1 }}>
                  {draft[g.trait]?.join(', ') || (openTrait === g.trait ? '▲' : '▼')}
                </Muted>
              </Pressable>
              {openTrait === g.trait ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, padding: 10, paddingTop: 0 }}>
                  {g.values.map((v) => {
                    const on = (draft[g.trait] ?? []).includes(v.value)
                    const count =
                      (v as { count?: number; total?: number; listed?: number }).count ??
                      (v as { total?: number }).total ??
                      (v as { listed?: number }).listed
                    return (
                      <Pressable
                        key={v.value}
                        onPress={() => toggle(g.trait, v.value)}
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 6,
                          borderRadius: 999,
                          borderWidth: 1.5,
                          borderColor: on ? C.ink : C.border,
                          backgroundColor: on ? C.pinkSoft : C.bg,
                        }}
                      >
                        <T style={{ fontSize: 13 }}>
                          {v.value}
                          {count != null ? ` (${count})` : ''}
                        </T>
                      </Pressable>
                    )
                  })}
                </View>
              ) : null}
            </View>
          ))}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button style={{ flex: 1 }} kind="ghost" title="Clear" onPress={() => setDraft({})} />
            <Button
              style={{ flex: 1 }}
              title="Show"
              onPress={() => {
                onChange(draft)
                setOpen(false)
              }}
            />
          </View>
        </Sheet>
      ) : null}
    </>
  )
}

/** The picked trait values as chips you can tap off. */
export function ActiveFilters({ picked, onChange }: { picked: Traits; onChange: (t: Traits) => void }) {
  const list = Object.entries(picked).flatMap(([t, vs]) => vs.map((v) => [t, v] as const))
  if (!list.length) return null
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {list.map(([t, v]) => (
        <Pressable
          key={`${t}:${v}`}
          onPress={() => {
            const vals = (picked[t] ?? []).filter((x) => x !== v)
            const next = { ...picked }
            if (vals.length) next[t] = vals
            else delete next[t]
            onChange(next)
          }}
          style={{
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderRadius: 999,
            backgroundColor: C.lilacSoft,
            borderWidth: 1.5,
            borderColor: C.ink,
          }}
        >
          <T style={{ fontSize: 12 }}>
            {t}: {v} ✕
          </T>
        </Pressable>
      ))}
      <Pressable onPress={() => onChange({})} style={{ paddingHorizontal: 6, paddingVertical: 5 }}>
        <T w="semibold" style={{ fontSize: 12, color: C.pinkDeep }}>
          Clear all
        </T>
      </Pressable>
    </View>
  )
}

/** Previous · page x of y · Next. */
export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  if (pages <= 1) return null
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <Button kind="ghost" small title="‹ Previous" disabled={page <= 1} onPress={() => onPage(page - 1)} />
      <Muted>
        Page {page} of {pages}
      </Muted>
      <Button kind="ghost" small title="Next ›" disabled={page >= pages} onPress={() => onPage(page + 1)} />
    </View>
  )
}

/** An NFT tile: picture, rarity rank, a badge, the name and an optional line under it. */
export function Tile({
  image,
  name,
  rank,
  badge,
  sub,
  selected,
  onPress,
  asset,
  children,
}: {
  image?: string | null
  name?: string | null
  rank?: number | null
  badge?: string
  sub?: string
  selected?: boolean
  onPress?: () => void
  asset?: string | null
  children?: React.ReactNode
}) {
  const press = onPress ?? (asset ? () => router.push({ pathname: '/nft/[asset]', params: { asset } }) : undefined)
  return (
    <View style={{ width: '31.5%', gap: 4 }}>
      <Pressable
        disabled={!press}
        onPress={press}
        accessibilityRole={press ? 'button' : undefined}
        accessibilityState={selected != null ? { selected } : undefined}
      >
        <View
          style={{
            aspectRatio: 1,
            borderRadius: 14,
            overflow: 'hidden',
            borderWidth: selected ? 4 : 2,
            borderColor: selected ? C.pinkDeep : C.ink,
            backgroundColor: C.pinkSoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {img(image) ? (
            <Image
              source={{ uri: img(image)! }}
              style={{ width: '100%', height: '100%' }}
              contentFit="cover"
              transition={120}
            />
          ) : (
            <T style={{ fontSize: 26 }}>🍬</T>
          )}
          {rank ? (
            <View
              style={{
                position: 'absolute',
                top: 4,
                left: 4,
                paddingHorizontal: 5,
                borderRadius: 8,
                backgroundColor: 'rgba(30,21,48,0.75)',
              }}
            >
              <T w="bold" style={{ fontSize: 10, color: '#fff' }}>
                #{rank}
              </T>
            </View>
          ) : null}
          {badge ? (
            <View
              style={{
                position: 'absolute',
                bottom: 4,
                right: 4,
                paddingHorizontal: 5,
                borderRadius: 8,
                backgroundColor: C.mint,
              }}
            >
              <T w="bold" style={{ fontSize: 10 }}>
                {badge}
              </T>
            </View>
          ) : null}
        </View>
        <Muted numberOfLines={1} style={{ fontSize: 12, marginTop: 4 }}>
          {name || 'NFT'}
        </Muted>
        {sub ? (
          <Muted numberOfLines={1} style={{ fontSize: 11 }}>
            {sub}
          </Muted>
        ) : null}
      </Pressable>
      {children}
    </View>
  )
}

export const Tiles = ({ children }: { children: React.ReactNode }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>
)

/** "5m ago", "3h ago", "2d ago", then the date. */
export function ago(at: string) {
  const t = new Date(at).getTime()
  if (Number.isNaN(t)) return ''
  const s = Math.max(0, (Date.now() - t) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d ago`
  return new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export const money = usd
