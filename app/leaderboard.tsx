import { useState } from 'react'
import { Pressable, RefreshControl, View } from 'react-native'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'
import { img, short, usd } from '@/lib/format'
import { Card, ErrorBox, Loading, Muted, SectionTitle, T } from '@/components/ui'
import { Screen, Segmented } from '@/components/kit'
import { C } from '@/constants/theme'

// Leaderboard: top collectors, traders and creators, and the points seasons.

type Board = 'collectors' | 'traders' | 'creators' | 'points'
type Period = 'week' | 'month' | 'all'
type Row = { place: number | null; wallet: string; score?: number; points?: number; handle?: string | null; avatar?: string | null; nfts?: number; trades?: number }
type Season = { id: number; name: string; startsAt: string; endsAt: string; rewards: string | null; live: boolean }
type Data = { rows: Row[]; me?: Row | null; season?: Season | null; seasons?: Season[]; rules?: string[]; players?: number }

const medal = (n: number | null) => (n === 1 ? '🥇' : n === 2 ? '🥈' : n === 3 ? '🥉' : n ? `#${n}` : '–')

export default function Leaderboard() {
  const { user } = useSession()
  const [board, setBoard] = useState<Board>('collectors')
  const [period, setPeriod] = useState<Period>('week')
  const [season, setSeason] = useState<number | null>(null)
  const q = useQuery({
    queryKey: ['leaderboard', board, period, season, user?.wallet],
    queryFn: () =>
      api<Data>(board === 'points' ? `/api/leaderboard?board=points${season ? `&season=${season}` : ''}` : `/api/leaderboard?board=${board}&period=${period}`, {
        auth: board === 'points' && Boolean(user?.wallet),
      }),
  })
  const d = q.data
  const value = (r: Row) => (board === 'points' ? `${Math.round(r.points ?? 0).toLocaleString('en-US')} pts` : usd(r.score ?? 0))
  const line = (r: Row, mine = false) => (
    <Pressable
      key={`${r.wallet}${mine ? '-me' : ''}`}
      onPress={() => router.push({ pathname: '/u/[wallet]', params: { wallet: r.wallet } })}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: mine ? 10 : 0, borderRadius: 14, backgroundColor: mine ? C.pinkSoft : 'transparent', opacity: pressed ? 0.6 : 1 })}
    >
      <T w="bold" style={{ width: 40, fontSize: 16 }}>
        {medal(r.place)}
      </T>
      <View style={{ width: 34, height: 34, borderRadius: 17, overflow: 'hidden', backgroundColor: C.lilacSoft, alignItems: 'center', justifyContent: 'center' }}>
        {r.avatar ? <Image source={{ uri: img(r.avatar)! }} style={{ width: '100%', height: '100%' }} /> : <T>🙂</T>}
      </View>
      <T w="semibold" numberOfLines={1} style={{ flex: 1 }}>
        {mine ? 'You' : r.handle ? `@${r.handle}` : short(r.wallet)}
      </T>
      <T w="bold">{value(r)}</T>
    </Pressable>
  )
  return (
    <Screen refresh={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={C.pinkDeep} colors={[C.pinkDeep]} />}>
      <Segmented
        options={[
          ['collectors', 'Collectors'],
          ['traders', 'Traders'],
          ['creators', 'Creators'],
          ['points', '⭐ Points'],
        ]}
        value={board}
        onChange={setBoard}
      />
      {board !== 'points' ? (
        <Segmented
          options={[
            ['week', 'This week'],
            ['month', 'This month'],
            ['all', 'All time'],
          ]}
          value={period}
          onChange={setPeriod}
        />
      ) : d?.seasons && d.seasons.length > 1 ? (
        <Segmented options={d.seasons.slice(0, 6).map((s) => [s.id, s.name] as [number, string])} value={season ?? d.season?.id ?? d.seasons[0].id} onChange={setSeason} />
      ) : null}
      {board === 'points' && d?.season ? (
        <Card tint={C.lilacSoft} style={{ gap: 6 }}>
          <T w="bold" style={{ fontSize: 18 }}>
            {d.season.name}
            {d.season.live ? ' · live' : ''}
          </T>
          <Muted>
            {new Date(d.season.startsAt).toLocaleDateString()} – {new Date(d.season.endsAt).toLocaleDateString()}
          </Muted>
          {d.season.rewards ? <T>{d.season.rewards}</T> : null}
          {d.rules?.map((r) => (
            <Muted key={r}>• {r}</Muted>
          ))}
        </Card>
      ) : null}
      {board === 'points' && d?.me ? line(d.me, true) : null}
      <Card style={{ gap: 2 }}>
        <SectionTitle>{board === 'points' ? 'Standings' : board === 'collectors' ? 'Top collectors' : board === 'traders' ? 'Top traders' : 'Top creators'}</SectionTitle>
        {q.isLoading ? (
          <Loading />
        ) : q.error ? (
          <ErrorBox message={(q.error as Error).message} onRetry={() => q.refetch()} />
        ) : board === 'points' && !d?.season ? (
          <Muted>No points season yet.</Muted>
        ) : !d?.rows.length ? (
          <Muted>No one here yet.</Muted>
        ) : (
          d.rows.map((r) => line(r))
        )}
      </Card>
    </Screen>
  )
}
