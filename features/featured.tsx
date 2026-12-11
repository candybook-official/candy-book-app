import { useEffect, useRef, useState } from 'react'
import { FlatList, Pressable, View, useWindowDimensions } from 'react-native'
import { Image } from 'expo-image'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { img } from '@/lib/format'
import { openInApp, openWeb } from '@/lib/links'
import { SectionTitle, T } from '@/components/ui'
import { AppConfig } from '@/constants/app-config'
import { C } from '@/constants/theme'

// "Featured projects" (the website's home page banners, managed in Admin → Featured): swipe through them;
// two or more move on every 6 seconds. A tap opens the banner's link (in the app when it's a Candybook page).

type Banner = {
  id: number
  title: string
  body: string
  image: string
  link: string
  external: boolean
  button: string
  showText: boolean
}

const EVERY_MS = 6000

function open(b: Banner) {
  fetch(`${AppConfig.apiUrl}/api/featured/${b.id}/click`, { method: 'POST' }).catch(() => undefined)
  if (b.external) void openWeb(b.link)
  else openInApp(b.link)
}

export function FeaturedProjects() {
  const q = useQuery({
    queryKey: ['featured-banners'],
    staleTime: 60_000,
    queryFn: () => api<{ items: Banner[] }>('/api/featured', { auth: false }),
  })
  const items = q.data?.items ?? []
  const { width } = useWindowDimensions()
  const w = width - 32
  const list = useRef<FlatList<Banner>>(null)
  const [i, setI] = useState(0)
  const [touching, setTouching] = useState(false)
  useEffect(() => {
    if (items.length < 2 || touching) return
    const t = setInterval(() => {
      setI((n) => {
        const next = (n + 1) % items.length
        list.current?.scrollToOffset({ offset: next * w, animated: true })
        return next
      })
    }, EVERY_MS)
    return () => clearInterval(t)
  }, [items.length, touching, w])
  if (!items.length) return null
  return (
    <View style={{ gap: 10 }}>
      <SectionTitle>Featured projects</SectionTitle>
      <FlatList
        ref={list}
        horizontal
        pagingEnabled
        data={items}
        keyExtractor={(b) => String(b.id)}
        showsHorizontalScrollIndicator={false}
        onScrollBeginDrag={() => setTouching(true)}
        onMomentumScrollEnd={(e) => {
          setI(Math.round(e.nativeEvent.contentOffset.x / w))
          setTouching(false)
        }}
        getItemLayout={(_, index) => ({ length: w, offset: w * index, index })}
        renderItem={({ item: b }) => (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`${b.title}: ${b.button}`}
            onPress={() => open(b)}
            style={{ width: w }}
          >
            <View
              style={{
                borderRadius: 22,
                borderWidth: 2.5,
                borderBottomWidth: 5,
                borderColor: C.ink,
                overflow: 'hidden',
                backgroundColor: C.pinkSoft,
              }}
            >
              <Image
                source={{ uri: img(b.image)! }}
                style={{ width: '100%', aspectRatio: 3 }}
                contentFit="cover"
                transition={150}
              />
              <View
                style={{
                  position: 'absolute',
                  left: 10,
                  right: 10,
                  bottom: 10,
                  flexDirection: 'row',
                  alignItems: 'flex-end',
                  gap: 8,
                }}
              >
                {b.showText ? (
                  <View style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.85)', borderRadius: 12, padding: 6 }}>
                    <T w="bold" numberOfLines={1}>
                      {b.title}
                    </T>
                  </View>
                ) : (
                  <View style={{ flex: 1 }} />
                )}
                <View
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 999,
                    borderWidth: 2,
                    borderColor: C.ink,
                    backgroundColor: C.pink,
                  }}
                >
                  <T w="bold" style={{ fontSize: 13 }}>
                    {b.button} {b.external ? '↗' : '→'}
                  </T>
                </View>
              </View>
            </View>
          </Pressable>
        )}
      />
      {items.length > 1 ? (
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
          {items.map((b, n) => (
            <Pressable
              key={b.id}
              accessibilityLabel={`Show ${b.title}`}
              hitSlop={6}
              onPress={() => {
                setI(n)
                list.current?.scrollToOffset({ offset: n * w, animated: true })
              }}
              style={{
                width: n === i ? 18 : 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: n === i ? C.pinkDeep : C.border,
              }}
            />
          ))}
        </View>
      ) : null}
    </View>
  )
}
