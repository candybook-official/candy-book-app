import { useRef, useState } from 'react'
import { Pressable, View } from 'react-native'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'
import { img, usd } from '@/lib/format'
import type { Nft } from '@/lib/types'
import { Button, Card, ErrorBox, Loading, Muted, SectionTitle, T } from '@/components/ui'
import { Field, Screen, Segmented } from '@/components/kit'
import { TxSheet, type Job } from '@/features/tx'
import { jobs } from '@/features/jobs'
import { C } from '@/constants/theme'
import { AppConfig } from '@/constants/app-config'

// Start a raffle: pick the prize (an NFT from your wallet, SOL or any token), set the tickets and how long it runs.
// The prize moves into the Candybook raffle wallet when you sign, and waits there until the draw.

const DURATIONS: [number, string][] = [
  [1, '1h'],
  [6, '6h'],
  [12, '12h'],
  [24, '1 day'],
  [72, '3 days'],
  [168, '7 days'],
  [336, '14 days'],
]
const WINNERS = 10
const TICKETS = 10_000

const num = (v: string) => v.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1')
const int = (v: string) => v.replace(/\D/g, '')

function NftPicker({ value, onPick }: { value: Nft | null; onPick: (n: Nft) => void }) {
  const { user } = useSession()
  const [search, setSearch] = useState('')
  const q = useQuery({ queryKey: ['my-nfts', user?.wallet], enabled: Boolean(user?.wallet), queryFn: () => api<{ nfts: Nft[] }>('/api/my-nfts') })
  if (q.isLoading) return <Loading label="Loading your NFTs" />
  if (q.error) return <ErrorBox message={(q.error as Error).message} onRetry={() => q.refetch()} />
  const all = q.data?.nfts ?? []
  if (!all.length) return <Muted>No NFTs from verified collections in this wallet.</Muted>
  const shown = search ? all.filter((n) => `${n.name} ${n.collectionName ?? ''}`.toLowerCase().includes(search.toLowerCase())) : all
  return (
    <View style={{ gap: 10 }}>
      {all.length > 9 ? <Field value={search} onChangeText={setSearch} placeholder="Search your NFTs" autoCapitalize="none" /> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {shown.slice(0, 60).map((n) => {
          const on = value?.id === n.id
          return (
            <Pressable key={n.id} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={n.name} onPress={() => onPick(n)} style={{ width: '31.5%', gap: 4 }}>
              <View style={{ aspectRatio: 1, borderRadius: 14, overflow: 'hidden', borderWidth: on ? 4 : 2, borderColor: on ? C.pinkDeep : C.ink, backgroundColor: C.lilacSoft }}>
                {n.image ? <Image source={{ uri: img(n.image)! }} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : null}
              </View>
              <Muted numberOfLines={1} style={{ fontSize: 12 }}>
                {on ? '✓ ' : ''}
                {n.name}
              </Muted>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

export default function NewRaffle() {
  const { user } = useSession()
  const [kind, setKind] = useState<'nft' | 'sol' | 'token'>('nft')
  const [nft, setNft] = useState<Nft | null>(null)
  const [amount, setAmount] = useState('')
  const [mint, setMint] = useState('')
  const [winners, setWinners] = useState(1)
  const [ticketUsd, setTicketUsd] = useState('1')
  const [maxTickets, setMaxTickets] = useState('100')
  const [ticketsNote, setTicketsNote] = useState(false)
  const [hours, setHours] = useState(24)
  const [more, setMore] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [maxPerWallet, setMaxPerWallet] = useState('')
  const [minTickets, setMinTickets] = useState('')
  const [gate, setGate] = useState('')
  const [job, setJob] = useState<Job | null>(null)
  const created = useRef<string | null>(null)

  if (!user?.wallet) {
    return (
      <Screen>
        <Card style={{ gap: 12 }}>
          <T w="bold" style={{ fontSize: 20 }}>
            Sign in to start a raffle
          </T>
          <Muted>Put up an NFT, SOL or tokens, sell tickets and let a provably fair draw pick the winners.</Muted>
          <Button title="Sign in" onPress={() => router.push('/sign-in')} />
        </Card>
      </Screen>
    )
  }

  const total = Number(maxTickets) || 0
  const gross = (Number(ticketUsd) || 0) * total
  const ready = (kind === 'nft' ? Boolean(nft) : Number(amount) > 0 && (kind === 'sol' || mint.trim().length >= 32)) && Number(ticketUsd) > 0 && total >= 2
  const setTickets = (v: string) => {
    const d = int(v)
    if (Number(d) > TICKETS) {
      setMaxTickets(String(TICKETS))
      setTicketsNote(true)
    } else {
      setMaxTickets(d)
      setTicketsNote(false)
    }
  }
  const capTo = (v: string, set: (s: string) => void) => {
    const d = int(v)
    set(total && Number(d) > total ? String(total) : d)
  }
  const body = {
    prize: kind === 'nft' ? { kind, asset: nft?.id ?? '' } : kind === 'sol' ? { kind, amount } : { kind, mint: mint.trim(), amount },
    title: title.trim(),
    description: description.trim(),
    ticketUsd,
    maxTickets,
    winners: kind === 'nft' ? 1 : winners,
    maxPerWallet: maxPerWallet || null,
    minTickets: minTickets || null,
    durationHours: hours,
    gate: gate.trim() || null,
  }

  return (
    <Screen>
      <Card style={{ gap: 12 }}>
        <SectionTitle>1. Prize</SectionTitle>
        <Segmented
          options={[
            ['nft', 'NFT'],
            ['sol', 'SOL'],
            ['token', 'Token'],
          ]}
          value={kind}
          onChange={setKind}
        />
        {kind === 'nft' ? (
          <>
            <Muted>Pick an NFT from your wallet. Candybook collections and other verified collections both work.</Muted>
            <NftPicker value={nft} onPick={setNft} />
          </>
        ) : (
          <>
            {kind === 'token' ? <Field label="Token mint address" value={mint} onChangeText={(v) => setMint(v.trim())} placeholder="Token address" autoCapitalize="none" autoCorrect={false} /> : null}
            <Field
              label={`${kind === 'sol' ? 'SOL' : 'Amount'} to give away`}
              note="Shared equally between the winners."
              value={amount}
              onChangeText={(v) => setAmount(num(v))}
              placeholder={kind === 'sol' ? '1.5' : '1000000'}
              keyboardType="decimal-pad"
            />
            <View style={{ gap: 6 }}>
              <T w="semibold">Winners</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {Array.from({ length: WINNERS }, (_, i) => i + 1).map((w) => (
                  <Pressable
                    key={w}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: winners === w }}
                    onPress={() => setWinners(w)}
                    style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: winners === w ? C.ink : C.border, backgroundColor: winners === w ? C.pinkSoft : C.surface, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <T w={winners === w ? 'bold' : 'medium'}>{w}</T>
                  </Pressable>
                ))}
              </View>
            </View>
          </>
        )}
      </Card>

      <Card style={{ gap: 12 }}>
        <SectionTitle>2. Tickets</SectionTitle>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Field style={{ flex: 1 }} label="Ticket price" prefix="$" value={ticketUsd} onChangeText={(v) => setTicketUsd(num(v))} keyboardType="decimal-pad" />
          <Field style={{ flex: 1 }} label="Total tickets" value={maxTickets} onChangeText={setTickets} keyboardType="number-pad" />
        </View>
        {ticketsNote ? <Muted>That&apos;s the most tickets a raffle can have, so we set it to the most.</Muted> : null}
        <View style={{ gap: 6 }}>
          <T w="semibold">Runs for</T>
          <Segmented options={DURATIONS} value={hours} onChange={setHours} />
        </View>
        <Muted>
          Buyers pay in ${AppConfig.tokenSymbol} at the live price. If every ticket sells you collect {usd(gross)} worth of ${AppConfig.tokenSymbol} after the draw. The raffle ends early if it sells out.
        </Muted>
      </Card>

      <Pressable onPress={() => setMore((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: more }} style={{ paddingVertical: 4 }}>
        <T w="semibold" style={{ color: C.pinkDeep }}>
          {more ? '− Fewer options' : '+ More options: title, limits, minimum, holders only'}
        </T>
      </Pressable>
      {more ? (
        <Card style={{ gap: 12 }}>
          <Field label="Title (optional)" value={title} onChangeText={(v) => setTitle(v.slice(0, 80))} placeholder={nft ? `Win ${nft.name}` : 'Win …'} />
          <Field label="Description (optional)" value={description} onChangeText={(v) => setDescription(v.slice(0, 1000))} multiline style={{ minHeight: 90 }} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Field style={{ flex: 1 }} label="Per wallet" value={maxPerWallet} onChangeText={(v) => capTo(v, setMaxPerWallet)} placeholder="No limit" keyboardType="number-pad" />
            <Field style={{ flex: 1 }} label="Minimum to draw" value={minTickets} onChangeText={(v) => capTo(v, setMinTickets)} placeholder="None" keyboardType="number-pad" />
          </View>
          <Muted>With a minimum, if fewer tickets sell by the end every buyer gets a full refund and you take the prize back.</Muted>
          <Field label="Holders only (optional)" value={gate} onChangeText={setGate} placeholder="Collection address or Candybook link" autoCapitalize="none" autoCorrect={false} />
        </Card>
      ) : null}

      <Button
        title="Review raffle"
        disabled={!ready}
        onPress={() =>
          setJob(
            jobs.raffleCreate(body, (res) => {
              created.current = res?.raffleId ? String(res.raffleId) : null
            }),
          )
        }
      />
      <Muted style={{ textAlign: 'center' }}>The prize waits in the Candybook raffle wallet until the draw. You can cancel and take it back while no tickets are sold.</Muted>
      {job ? (
        <TxSheet
          job={job}
          onClose={(done) => {
            setJob(null)
            if (done && created.current) router.replace({ pathname: '/raffle/[id]', params: { id: created.current } })
          }}
        />
      ) : null}
    </Screen>
  )
}
