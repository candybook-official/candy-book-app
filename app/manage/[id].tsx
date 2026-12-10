import { useState } from 'react'
import { RefreshControl, View } from 'react-native'
import { Image } from 'expo-image'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'
import { img } from '@/lib/format'
import { openWeb } from '@/lib/links'
import { Button, Card, ErrorBox, Loading, Muted, SectionTitle, T } from '@/components/ui'
import { Screen } from '@/components/kit'
import { EditImages } from '@/features/creator/images'
import { AllowlistSnapshot, Airdrop, Analytics, Announcements, Escrow, PageDetails, Share, Snapshot, Verify } from '@/features/creator/tools'
import type { Owned } from '@/features/creator/types'
import { C } from '@/constants/theme'
import { formatError } from '@/utils/format-error'

// Manage one collection: images, analytics, reveal, verify, escrow, page details, airdrop, snapshots,
// updates to holders, allowlist from a snapshot, share, end mint. Claimed outside projects get the page tools.

const solscan = (a: string) => `https://solscan.io/account/${a}`

function Confirm({ text, ok, onYes, onNo }: { text: string; ok: string; onYes: () => void; onNo: () => void }) {
  return (
    <Card tint={C.pinkSoft} style={{ gap: 10 }}>
      <T w="semibold">{text}</T>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button style={{ flex: 1 }} kind="ghost" small title="Not now" onPress={onNo} />
        <Button style={{ flex: 1 }} small title={ok} onPress={onYes} />
      </View>
    </Card>
  )
}

export default function Manage() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { user } = useSession()
  const qc = useQueryClient()
  const key = ['owned', id]
  const q = useQuery({ queryKey: key, enabled: Boolean(user?.wallet), refetchInterval: 10_000, queryFn: async () => (await api<{ collection: Owned }>(`/api/collections/${id}`)).collection })
  const [ask, setAsk] = useState<'' | 'reveal' | 'end'>('')
  const [error, setError] = useState('')
  const c = q.data
  const set = (next: Owned) => qc.setQueryData(key, next)
  const act = async (path: 'reveal' | 'end') => {
    setAsk('')
    setError('')
    try {
      const d = await api<{ collection: Owned }>(`/api/collections/${id}/${path}`, { body: {} })
      set(d.collection)
    } catch (e) {
      setError(formatError(e))
    }
  }

  if (!user?.wallet) {
    return (
      <Screen>
        <Card style={{ gap: 10 }}>
          <Muted>Sign in with the account you launched it with.</Muted>
          <Button title="Sign in" onPress={() => router.push('/sign-in')} />
        </Card>
      </Screen>
    )
  }
  if (q.isLoading) return <Loading label="Loading your collection" />
  if (q.error || !c) {
    return (
      <View style={{ padding: 16 }}>
        <ErrorBox message={q.error ? (q.error as Error).message : 'Not found'} onRetry={() => q.refetch()} />
      </View>
    )
  }
  const external = c.status === 'EXTERNAL'
  if (!external && !['LIVE', 'ENDING', 'CLOSED'].includes(c.status)) {
    return (
      <Screen>
        <Stack.Screen options={{ title: c.name }} />
        <Card style={{ gap: 10, alignItems: 'center' }}>
          <Muted>This collection isn&apos;t live yet.</Muted>
          <Button title="Continue setup" onPress={() => router.replace({ pathname: '/setup/[id]', params: { id: c.id } })} />
        </Card>
      </Screen>
    )
  }
  return (
    <Screen refresh={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={C.pinkDeep} colors={[C.pinkDeep]} />}>
      <Stack.Screen options={{ title: c.name }} />
      <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 60, height: 60, borderRadius: 16, overflow: 'hidden', borderWidth: 2, borderColor: C.ink, backgroundColor: C.pinkSoft }}>
            {c.image ? <Image source={{ uri: img(c.image)! }} style={{ width: '100%', height: '100%' }} /> : null}
          </View>
          <View style={{ flex: 1 }}>
            <T w="bold" style={{ fontSize: 18 }} numberOfLines={1}>
              {c.name} {c.verified ? '✔︎' : ''}
            </T>
            <Muted>
              {external
                ? 'Listed project · claimed by you'
                : `${c.minted.toLocaleString('en-US')} / ${c.supply.toLocaleString('en-US')} minted · ${c.status === 'LIVE' ? 'Live' : c.status === 'ENDING' ? 'Closing' : 'Closed'}`}
            </Muted>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button style={{ flex: 1 }} kind="ghost" small title="View page" onPress={() => router.push({ pathname: '/c/[slug]', params: { slug: c.slug } })} />
          {c.collectionAddress ? <Button style={{ flex: 1 }} kind="ghost" small title="On-chain" onPress={() => void openWeb(solscan(c.collectionAddress!))} /> : null}
        </View>
      </Card>
      {error ? <ErrorBox message={error} /> : null}
      {c.collectionAddress ? <Analytics c={c} /> : null}
      <EditImages c={c} onChanged={set} />

      {!external && c.hiddenMint ? (
        <Card style={{ gap: 8 }}>
          <SectionTitle>Reveal</SectionTitle>
          {c.revealed ? (
            <Muted>Revealed. New mints get their art right after they&apos;re minted.</Muted>
          ) : c.revealRequested ? (
            <Muted>Revealing… minted NFTs are getting their art now.</Muted>
          ) : ask === 'reveal' ? (
            <Confirm text="Reveal the art now? Every minted NFT gets its real art, and new mints get theirs right away. This can't be undone." ok="Reveal now" onYes={() => act('reveal')} onNo={() => setAsk('')} />
          ) : (
            <>
              <Muted>Your NFTs show the placeholder until you reveal. If you don&apos;t, they reveal automatically when the mint ends.</Muted>
              <Button title="Reveal now" onPress={() => setAsk('reveal')} />
            </>
          )}
          {c.revealHash ? (
            <Muted selectable style={{ fontSize: 11 }}>
              Reveal commitment: {c.revealHash}
            </Muted>
          ) : null}
        </Card>
      ) : null}

      <Verify c={c} onChanged={set} />
      {!external ? <Escrow c={c} /> : null}
      <PageDetails key={c.id} c={c} onChanged={set} />
      {!external ? <Airdrop c={c} onDone={() => void q.refetch()} /> : null}
      <Snapshot c={c} />
      <Announcements c={c} />
      {!external && c.status === 'LIVE' ? <AllowlistSnapshot c={c} onDone={() => void q.refetch()} /> : null}
      {!external ? <Share c={c} /> : null}

      {!external && c.status === 'LIVE' ? (
        <Card style={{ gap: 8 }}>
          <SectionTitle>End the mint</SectionTitle>
          {ask === 'end' ? (
            <Confirm text={`End the mint for ${c.name}? Unminted items won't be mintable any more. Your rent and unused SOL come back to your wallet.`} ok="End mint now" onYes={() => act('end')} onNo={() => setAsk('')} />
          ) : (
            <>
              <Muted>Close the mint now. Unminted items can&apos;t be minted any more; your rent and unused SOL are refunded.</Muted>
              <Button kind="ghost" title="End mint now" onPress={() => setAsk('end')} />
            </>
          )}
        </Card>
      ) : null}
    </Screen>
  )
}
