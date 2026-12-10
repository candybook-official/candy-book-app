import { useEffect, useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { img, short } from '@/lib/format'
import { Loading, Muted, Pill, T } from '@/components/ui'
import { Field } from '@/components/kit'
import { C } from '@/constants/theme'

// Search collections, people and wallet / NFT addresses.

type Result = {
  collections: { slug: string; name: string; image: string | null; minted: number; supply: number; state: string; stateLabel: string; verified: boolean }[]
  profiles: { wallet: string; handle?: string | null; name?: string | null; avatar?: string | null }[]
  address: { label: string; href: string; value: string } | null
}

function Row({ image, title, sub, right, onPress, round }: { image?: string | null; title: string; sub?: string; right?: React.ReactNode; onPress: () => void; round?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ width: 48, height: 48, borderRadius: round ? 24 : 12, overflow: 'hidden', borderWidth: 2, borderColor: C.ink, backgroundColor: C.lilacSoft, alignItems: 'center', justifyContent: 'center' }}>
        {image ? <Image source={{ uri: img(image)! }} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : <T style={{ fontSize: 20 }}>{round ? '🙂' : '🍬'}</T>}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T w="semibold" numberOfLines={1} style={{ fontSize: 16 }}>
          {title}
        </T>
        {sub ? <Muted numberOfLines={1}>{sub}</Muted> : null}
      </View>
      {right}
    </Pressable>
  )
}

export default function Search() {
  const [text, setText] = useState('')
  const [term, setTerm] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setTerm(text.trim()), 300)
    return () => clearTimeout(t)
  }, [text])
  const q = useQuery({
    queryKey: ['search', term],
    enabled: term.length >= 2,
    queryFn: () => api<Result>(`/api/search?q=${encodeURIComponent(term)}`, { auth: false }),
  })
  const d = q.data
  const addr = d?.address?.value
  const addrKind = d?.address?.href?.startsWith('/nft/') ? 'nft' : 'wallet'
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Field value={text} onChangeText={setText} placeholder="Collections, people or an address" autoFocus autoCapitalize="none" autoCorrect={false} returnKeyType="search" />
      {term.length < 2 ? (
        <Muted style={{ textAlign: 'center', marginTop: 20 }}>Type at least two letters.</Muted>
      ) : q.isLoading ? (
        <Loading />
      ) : q.error ? (
        <Muted style={{ textAlign: 'center' }}>{(q.error as Error).message}</Muted>
      ) : (
        <>
          {addr ? (
            <View style={{ gap: 4 }}>
              <T w="bold" style={{ fontSize: 18 }}>
                Address
              </T>
              <Row
                title={short(addr, 6)}
                sub={addrKind === 'nft' ? 'Open this NFT' : 'Open this wallet'}
                onPress={() => (addrKind === 'nft' ? router.push({ pathname: '/nft/[asset]', params: { asset: addr } }) : router.push({ pathname: '/u/[wallet]', params: { wallet: addr } }))}
                round={addrKind !== 'nft'}
              />
            </View>
          ) : null}
          {d?.collections?.length ? (
            <View style={{ gap: 4 }}>
              <T w="bold" style={{ fontSize: 18 }}>
                Collections
              </T>
              {d.collections.map((c) => (
                <Row
                  key={c.slug}
                  image={c.image}
                  title={`${c.name}${c.verified ? ' ✓' : ''}`}
                  sub={c.supply ? `${c.minted.toLocaleString('en-US')} / ${c.supply.toLocaleString('en-US')} minted` : undefined}
                  right={c.stateLabel ? <Pill>{c.stateLabel}</Pill> : null}
                  onPress={() => router.push({ pathname: '/c/[slug]', params: { slug: c.slug } })}
                />
              ))}
            </View>
          ) : null}
          {d?.profiles?.length ? (
            <View style={{ gap: 4 }}>
              <T w="bold" style={{ fontSize: 18 }}>
                People
              </T>
              {d.profiles.map((p) => (
                <Row key={p.wallet} round image={p.avatar} title={p.name || (p.handle ? `@${p.handle}` : short(p.wallet))} sub={p.handle ? `@${p.handle}` : short(p.wallet)} onPress={() => router.push({ pathname: '/u/[wallet]', params: { wallet: p.wallet } })} />
              ))}
            </View>
          ) : null}
          {!addr && !d?.collections?.length && !d?.profiles?.length ? <Muted style={{ textAlign: 'center', marginTop: 20 }}>Nothing found for “{term}”.</Muted> : null}
        </>
      )}
    </ScrollView>
  )
}
