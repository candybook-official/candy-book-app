import { useState } from 'react'
import { Pressable, RefreshControl, View } from 'react-native'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'
import { img } from '@/lib/format'
import { Button, Card, ErrorBox, Loading, Muted, SectionTitle, T } from '@/components/ui'
import { Screen } from '@/components/kit'
import { CollectionCard } from '@/features/collections'
import { CANCELLABLE, SETUP_LABEL, asCard, sol, type Owned } from '@/features/creator/types'
import { C } from '@/constants/theme'
import { formatError } from '@/utils/format-error'

// Dashboard (from Profile → More, for creators): your collections in progress, launched ones (Manage opens the creator tools) and claimed projects.

type List = { setup: Owned[]; launched: Owned[]; projects: Owned[]; total: number; page: number; pages: number }

function SetupRow({ c, onCancelled }: { c: Owned; onCancelled: () => void }) {
  const [ask, setAsk] = useState(false)
  const [error, setError] = useState('')
  const pct = c.progressTotal ? Math.round(((c.progress ?? 0) / c.progressTotal) * 100) : 0
  return (
    <Card style={{ gap: 10 }}>
      <Pressable
        onPress={() => router.push({ pathname: '/setup/[id]', params: { id: c.id } })}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
        accessibilityRole="button"
      >
        <View
          style={{
            width: 52,
            height: 52,
            borderRadius: 14,
            overflow: 'hidden',
            borderWidth: 2,
            borderColor: C.ink,
            backgroundColor: C.pinkSoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {c.image ? (
            <Image source={{ uri: img(c.image)! }} style={{ width: '100%', height: '100%' }} />
          ) : (
            <T style={{ fontSize: 22 }}>🍬</T>
          )}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T w="bold" numberOfLines={1} style={{ fontSize: 16 }}>
            {c.name}
          </T>
          <Muted>
            {SETUP_LABEL[c.status] ?? c.status}
            {['UPLOADING', 'DEPLOYING'].includes(c.status) ? ` · ${pct}%` : ''}
          </Muted>
        </View>
        <T style={{ color: C.muted, fontSize: 20 }}>›</T>
      </Pressable>
      {CANCELLABLE.includes(c.status) ? (
        ask ? (
          <View style={{ gap: 8 }}>
            <T w="semibold">
              Delete {c.name} and everything uploaded for it? Nothing was paid, so there&apos;s nothing to refund.
            </T>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button style={{ flex: 1 }} kind="ghost" small title="Keep it" onPress={() => setAsk(false)} />
              <Button
                style={{ flex: 1 }}
                small
                title="Yes, delete"
                onPress={async () => {
                  try {
                    await api(`/api/collections/${c.id}`, { method: 'DELETE' })
                    onCancelled()
                  } catch (e) {
                    setError(formatError(e))
                  }
                }}
              />
            </View>
            {error ? <T style={{ color: C.down }}>{error}</T> : null}
          </View>
        ) : (
          <Button kind="ghost" small title="Cancel" onPress={() => setAsk(true)} />
        )
      ) : null}
    </Card>
  )
}

export default function Dashboard() {
  const { user } = useSession()
  const [page, setPage] = useState(1)
  const q = useQuery({
    queryKey: ['my-collections', user?.wallet, page],
    enabled: Boolean(user?.wallet),
    refetchInterval: 10_000,
    queryFn: () => api<List>(`/api/collections?page=${page}&limit=12`),
  })
  const d = q.data
  const refresh = (
    <RefreshControl
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      tintColor={C.pinkDeep}
      colors={[C.pinkDeep]}
    />
  )

  if (!user?.wallet) {
    return (
      <Screen>
        <Card style={{ gap: 12 }}>
          <Muted>Your collections, launches and listed projects, all in one place.</Muted>
          <Button title="Sign in" onPress={() => router.push('/sign-in')} />
        </Card>
      </Screen>
    )
  }
  if (q.isLoading || !d) {
    return (
      <Screen refresh={refresh}>
        {q.error ? (
          <ErrorBox message={(q.error as Error).message} onRetry={() => q.refetch()} />
        ) : (
          <Loading label="Loading your collections" />
        )}
      </Screen>
    )
  }
  if (!d.setup.length && !d.total && !d.projects.length) {
    return (
      <Screen refresh={refresh}>
        <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 28 }}>
          <T style={{ fontSize: 54 }}>🍬</T>
          <T w="bold" style={{ fontSize: 22, textAlign: 'center' }}>
            The Dashboard is for creators
          </T>
          <Muted style={{ textAlign: 'center' }}>
            Create a collection to get access. Your Dashboard is where you follow your launch, see live stats, airdrop,
            reveal and get paid.
          </Muted>
          <Button title="Create a collection" onPress={() => router.push('/create')} />
          <Button kind="ghost" small title="Explore collections" onPress={() => router.push('/')} />
        </Card>
      </Screen>
    )
  }
  return (
    <Screen refresh={refresh}>
      <SectionTitle right={<Button small title="New collection" onPress={() => router.push('/create')} />}>
        In progress
      </SectionTitle>
      {d.setup.length ? (
        d.setup.map((c) => <SetupRow key={c.id} c={c} onCancelled={() => void q.refetch()} />)
      ) : (
        <Muted>Nothing in progress.</Muted>
      )}

      <SectionTitle>Launched{d.total ? ` (${d.total})` : ''}</SectionTitle>
      {d.launched.length ? (
        d.launched.map((c) => (
          <View key={c.id} style={{ gap: 8 }}>
            <CollectionCard c={asCard(c)} />
            <Button
              kind="lilac"
              title="Manage"
              onPress={() => router.push({ pathname: '/manage/[id]', params: { id: c.id } })}
            />
            {c.status === 'ENDING' ? <Muted>Closing the mint and refunding your deposit…</Muted> : null}
            {c.status === 'CLOSED' && c.refundSignature && c.refundSignature !== 'none' ? (
              <Muted>Refunded {sol(c.refundLamports)} SOL</Muted>
            ) : null}
          </View>
        ))
      ) : (
        <Muted>No launched collections yet.</Muted>
      )}
      {d.pages > 1 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <Button kind="ghost" small title="‹ Newer" disabled={page <= 1} onPress={() => setPage((p) => p - 1)} />
          <Muted>
            {d.page} / {d.pages}
          </Muted>
          <Button kind="ghost" small title="Older ›" disabled={page >= d.pages} onPress={() => setPage((p) => p + 1)} />
        </View>
      ) : null}

      {d.projects.length ? (
        <>
          <SectionTitle>Your listed projects ({d.projects.length})</SectionTitle>
          <Muted>Collections launched elsewhere that you claimed. Edit their Candybook page here.</Muted>
          {d.projects.map((c) => (
            <View key={c.id} style={{ gap: 8 }}>
              <CollectionCard c={asCard(c)} />
              <Button
                kind="ghost"
                title="Edit page"
                onPress={() => router.push({ pathname: '/manage/[id]', params: { id: c.id } })}
              />
            </View>
          ))}
        </>
      ) : null}
    </Screen>
  )
}
