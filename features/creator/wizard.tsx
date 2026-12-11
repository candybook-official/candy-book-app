import { useState } from 'react'
import { View } from 'react-native'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'
import { img, usd } from '@/lib/format'
import { uploadFile } from '@/lib/upload'
import { Button, Card, ErrorBox, Loading, Muted, Pill, SectionTitle, T } from '@/components/ui'
import { TxSheet, type Job } from '@/features/tx'
import { DetailsForm } from '@/features/creator/details-form'
import { EditImages } from '@/features/creator/images'
import { pickFile } from '@/features/creator/kit'
import { CANCELLABLE, sol, type Owned, type PhaseView } from '@/features/creator/types'
import { AppConfig } from '@/constants/app-config'
import { C } from '@/constants/theme'
import { formatError } from '@/utils/format-error'

// Create a collection: details → zip upload → review + pay → deploy progress → live. Same flow as the website.

const SETUP = ['PAID', 'UPLOADING', 'DEPLOYING']
const sym = `$${AppConfig.tokenSymbol}`
const GATE_LABELS: Record<string, string> = {
  public: 'Everyone',
  allowlist: 'Allowlisted wallets',
  nft: 'Holders of an NFT collection',
  token: `${sym} holders`,
}
const STANDARD_NAME: Record<string, string> = {
  core: 'Metaplex Core',
  legacy: 'Metaplex Legacy',
  compressed: 'Compressed NFT',
}

type Detail = { collection: Owned; preview: { idx: number; image: string; name: string }[] }
type Quote = {
  supply: number
  standard: string
  storageLamports: string
  rentLamports: string
  collectionRentLamports: string
  hidden: boolean
  revealTxs: number
  revealLamports: string
  txCount: number
  networkFeesLamports: string
  bufferLamports: string
  depositLamports: string
  launchFeeTokens: string
  launchFeeUsd: number
  solPriceUsd: number
  tokenPriceUsd: number
  quotedAt: string
  rentRefundable: boolean
  tree?: { depth: number }
}

function Steps({ step }: { step: number }) {
  const names = ['Details', 'Upload', 'Pay', 'Launch']
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {names.map((n, i) => (
        <View key={n} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
          <View
            style={{
              width: 30,
              height: 30,
              borderRadius: 15,
              borderWidth: 2.5,
              borderColor: C.ink,
              backgroundColor: i < step ? C.mint : i === step ? C.pink : C.surface,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <T w="bold" style={{ fontSize: 13 }}>
              {i < step ? '✓' : i + 1}
            </T>
          </View>
          <T w={i === step ? 'bold' : 'medium'} style={{ fontSize: 12, color: i === step ? C.ink : C.muted }}>
            {n}
          </T>
        </View>
      ))}
    </View>
  )
}

function Bar({ pct, busy }: { pct: number; busy?: boolean }) {
  return (
    <View
      style={{
        height: 14,
        borderRadius: 7,
        borderWidth: 2,
        borderColor: C.ink,
        backgroundColor: C.surface,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          width: `${busy ? 100 : Math.max(2, Math.min(100, pct))}%`,
          height: '100%',
          backgroundColor: busy ? C.lilac : C.pink,
        }}
      />
    </View>
  )
}

function CancelSetup({ c }: { c: Owned }) {
  const [ask, setAsk] = useState(false)
  const [error, setError] = useState('')
  if (!CANCELLABLE.includes(c.status)) return null
  if (!ask) return <Button kind="ghost" small title="Cancel this collection" onPress={() => setAsk(true)} />
  return (
    <Card tint={C.pinkSoft} style={{ gap: 8 }}>
      <T w="semibold">
        Delete {c.name}, its details and everything you uploaded? Nothing was paid, so there&apos;s nothing to refund.
      </T>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button style={{ flex: 1 }} kind="ghost" small title="Keep it" onPress={() => setAsk(false)} />
        <Button
          style={{ flex: 1 }}
          small
          title="Yes, delete it"
          onPress={async () => {
            try {
              await api(`/api/collections/${c.id}`, { method: 'DELETE' })
              router.replace('/dashboard')
            } catch (e) {
              setError(formatError(e))
            }
          }}
        />
      </View>
      {error ? <T style={{ color: C.down }}>{error}</T> : null}
    </Card>
  )
}

function UploadStep({ c, onChanged, onEdit }: { c: Owned; onChanged: (c: Owned) => void; onEdit: () => void }) {
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState('')
  const checking = c.status === 'CHECKING'
  const send = async () => {
    setError('')
    const f = await pickFile(['application/zip', 'application/x-zip-compressed', 'application/octet-stream']).catch(
      () => null,
    )
    if (!f) return
    if (!/\.zip$/i.test(f.name)) return setError('Choose a .zip file')
    setProgress(0)
    try {
      const r = await uploadFile<{ collection: Owned }>(`/api/upload/${c.id}?kind=zip`, f.uri, setProgress)
      onChanged(r.collection)
    } catch (e) {
      setError(formatError(e))
    } finally {
      setProgress(null)
    }
  }
  return (
    <Card style={{ gap: 12 }}>
      <SectionTitle right={<Button kind="ghost" small title="Edit details" onPress={onEdit} />}>
        Upload your collection
      </SectionTitle>
      <Muted>One zip with every image and its metadata:</Muted>
      <Card tint={C.lilacSoft}>
        <T style={{ fontSize: 12, fontFamily: 'monospace' }}>
          {
            'images/0.png  images/1.png  ...\nmetadata/0.json  metadata/1.json  ...\ncollection.png   your collection image\nbanner.png       optional: wide banner\nhidden.png       optional: placeholder art'
          }
        </T>
      </Card>
      <Muted>
        Each metadata file needs a &quot;name&quot; and can have &quot;description&quot; and &quot;attributes&quot;.
        Numbering starts at 0 with no gaps.
      </Muted>
      {progress != null ? (
        <View style={{ gap: 6 }}>
          <T style={{ fontSize: 40, textAlign: 'center' }}>📦</T>
          <Bar pct={progress * 100} />
          <Muted>Uploading… {Math.round(progress * 100)}%</Muted>
        </View>
      ) : checking ? (
        <View style={{ gap: 6 }}>
          <T style={{ fontSize: 40, textAlign: 'center' }}>🔍</T>
          <Bar pct={0} busy />
          <Muted>Checking your zip…</Muted>
        </View>
      ) : (
        <Button title={c.status === 'INVALID' ? 'Upload a fixed zip' : 'Choose zip'} onPress={send} />
      )}
      {c.status === 'INVALID' && c.statusMessage ? (
        <Card tint={C.pinkSoft} style={{ gap: 4 }}>
          <T w="bold">Please fix these and upload again:</T>
          {c.statusMessage.split('\n').map((m) => (
            <T key={m}>• {m}</T>
          ))}
        </Card>
      ) : null}
      {c.status === 'DRAFT' && c.statusMessage ? <Muted style={{ color: C.down }}>{c.statusMessage}</Muted> : null}
      {error ? <T style={{ color: C.down }}>{error}</T> : null}
      <CancelSetup c={c} />
    </Card>
  )
}

function PhaseSummary({ phases, curve }: { phases: PhaseView[]; curve: boolean }) {
  return (
    <View style={{ gap: 8 }}>
      {phases.map((p) => (
        <View key={p.idx} style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <T w="semibold">
              {phases.length === 1 && p.gate === 'public' ? 'Public mint' : p.name} · {GATE_LABELS[p.gate]}
              {p.gate === 'token' ? ` ($${p.gateMinUsd}+)` : ''}
            </T>
            <Muted>
              {new Date(p.startAt).toLocaleString()} →{' '}
              {p.endAt ? new Date(p.endAt).toLocaleString() : 'no end (open until sold out)'}
              {p.walletLimit ? ` · ${p.walletLimit} per wallet` : ''}
              {p.supplyCap ? ` · phase supply ${p.supplyCap}` : ''}
            </Muted>
          </View>
          <T w="bold">{curve ? 'Curve' : p.priceUsd ? usd(p.priceUsd) : 'Free'}</T>
        </View>
      ))}
    </View>
  )
}

function ReviewStep({
  c,
  preview,
  onPaid,
  onEdit,
  onReupload,
  onChanged,
}: {
  c: Owned
  preview: Detail['preview']
  onPaid: () => void
  onEdit: () => void
  onReupload: () => void
  onChanged: (c: Owned) => void
}) {
  const [job, setJob] = useState<Job | null>(null)
  const q = useQuery({
    queryKey: ['launch-quote', c.id],
    refetchInterval: job ? false : 20_000,
    queryFn: async () => (await api<{ quote: Quote }>(`/api/collections/${c.id}/quote`)).quote,
  })
  const quote = q.data
  const toUsd = (l: string) => (quote ? usd((Number(l) / 1e9) * quote.solPriceUsd) : '')
  const row = (label: string, value: string, strong = false) => (
    <View
      key={label}
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 10,
        paddingVertical: 6,
        borderTopWidth: strong ? 2 : 1,
        borderColor: strong ? C.ink : C.border,
      }}
    >
      <T w={strong ? 'bold' : 'regular'} style={{ flex: 1 }}>
        {label}
      </T>
      <T w={strong ? 'bold' : 'semibold'} style={{ textAlign: 'right' }}>
        {value}
      </T>
    </View>
  )
  return (
    <View style={{ gap: 16 }}>
      <Card style={{ gap: 12 }}>
        <SectionTitle>{c.name}</SectionTitle>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button style={{ flex: 1 }} kind="ghost" small title="Edit details" onPress={onEdit} />
          <Button style={{ flex: 1 }} kind="ghost" small title="Upload again" onPress={onReupload} />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Pill>{`${c.supply.toLocaleString('en-US')} items`}</Pill>
          <Pill>{STANDARD_NAME[c.standard] ?? 'Metaplex Core'}</Pill>
          <Pill>{c.mintMode === 'pick' ? 'Buyers pick' : 'Random NFT'}</Pill>
          {c.escrow ? <Pill tint={C.mintSoft}>🛡️ Protected</Pill> : null}
          {c.pricing === 'curve' ? (
            <Pill tint={C.lilacSoft}>{`Curve · ${usd(c.curveStartUsd ?? 0)} + ${c.curveStepPct}% per NFT`}</Pill>
          ) : null}
          <Pill>{`${c.royaltyPct}% royalty`}</Pill>
          <Pill>{c.maxPerWallet ? `${c.maxPerWallet} per wallet overall` : 'No overall wallet limit'}</Pill>
          {c.hiddenMint ? <Pill>Hidden until reveal</Pill> : null}
          {c.referralPct > 0 ? <Pill>{`${c.referralPct}% referral reward`}</Pill> : null}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {[
            ...(c.image ? [{ idx: -1, image: c.image, name: 'Collection' }] : []),
            ...(c.hiddenMint && c.hiddenImage ? [{ idx: -2, image: c.hiddenImage, name: 'Before reveal' }] : []),
            ...preview,
          ].map((p) => (
            <View key={p.idx} style={{ width: '31.5%', gap: 4 }}>
              <Image
                source={{ uri: img(p.image)! }}
                style={{
                  width: '100%',
                  aspectRatio: 1,
                  borderRadius: 12,
                  borderWidth: 2,
                  borderColor: C.ink,
                  backgroundColor: C.pinkSoft,
                }}
                contentFit="cover"
              />
              <Muted numberOfLines={1} style={{ fontSize: 11 }}>
                {p.name}
              </Muted>
            </View>
          ))}
        </View>
        <T w="bold">Phases</T>
        <PhaseSummary phases={c.phases} curve={c.pricing === 'curve'} />
        {(c.payouts?.length ?? 0) > 1 ? (
          <>
            <T w="bold">Mint money</T>
            {c.payouts!.map((p) => (
              <View key={p.wallet} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <Muted numberOfLines={1} style={{ flex: 1 }}>
                  {p.wallet}
                </Muted>
                <T w="semibold">{p.pct}%</T>
              </View>
            ))}
          </>
        ) : null}
      </Card>
      {!c.banner ? <EditImages c={c} onChanged={onChanged} only="banner" /> : null}
      <Card style={{ gap: 8 }}>
        <SectionTitle>What the launch costs</SectionTitle>
        {q.error ? <ErrorBox message={(q.error as Error).message} onRetry={() => q.refetch()} /> : null}
        {!quote && !q.error ? <Loading label="Working out today's prices" /> : null}
        {quote ? (
          <View>
            {row(
              `Permanent storage (${quote.supply.toLocaleString('en-US')} images + metadata)`,
              `${sol(quote.storageLamports)} SOL`,
            )}
            {BigInt(quote.rentLamports) > 0n
              ? row(
                  quote.standard === 'compressed' ? 'Compressed NFT storage' : 'Candy Machine rent (refunded)',
                  `${sol(quote.rentLamports)} SOL`,
                )
              : null}
            {row(
              quote.standard === 'legacy'
                ? 'Collection NFT + lookup table rent'
                : quote.standard === 'compressed'
                  ? 'Collection + lookup table rent'
                  : 'Collection account rent',
              `${sol(quote.collectionRentLamports)} SOL`,
            )}
            {quote.hidden
              ? row(
                  `Reveal (${quote.revealTxs.toLocaleString('en-US')} transactions)`,
                  `${sol(quote.revealLamports)} SOL`,
                )
              : null}
            {row(
              `Network fees to deploy and close (${quote.txCount} transactions)`,
              `${sol(quote.networkFeesLamports)} SOL`,
            )}
            {row('Buffer for price changes (unused part refunded)', `${sol(quote.bufferLamports)} SOL`)}
            {row('SOL deposit', `${sol(quote.depositLamports)} SOL ≈ ${toUsd(quote.depositLamports)}`, true)}
            {row('Platform fee', `${quote.launchFeeTokens} ${sym} ≈ ${usd(quote.launchFeeUsd)}`, true)}
          </View>
        ) : null}
        {quote ? (
          <Muted>
            Live prices: 1 SOL ≈ {usd(quote.solPriceUsd)} · 1 {sym} ≈ ${Number(quote.tokenPriceUsd).toPrecision(3)} ·
            updated {new Date(quote.quotedAt).toLocaleTimeString()}. You pay the prices at the moment you sign. When the
            mint closes, {quote.rentRefundable ? 'the Candy Machine rent and ' : ''}any unused SOL come back to your
            wallet automatically.
          </Muted>
        ) : null}
        {quote ? (
          <Button
            title="Pay and launch"
            onPress={() =>
              setJob({
                title: 'Pay and launch',
                body: {},
                prepareUrl: `/api/collections/${c.id}/pay`,
                submitUrl: `/api/collections/${c.id}/pay/submit`,
                actionLabel: 'Pay',
                doneText: 'Paid! Your launch is starting.',
              })
            }
          />
        ) : null}
        {quote ? <Button kind="ghost" small title="Refresh prices" onPress={() => void q.refetch()} /> : null}
      </Card>
      <CancelSetup c={c} />
      {job ? (
        <TxSheet
          job={job}
          onClose={(done) => {
            setJob(null)
            if (done) onPaid()
          }}
        />
      ) : null}
    </View>
  )
}

function ProgressStep({ c, onChanged }: { c: Owned; onChanged: (c: Owned) => void }) {
  const live = ['LIVE', 'ENDING', 'CLOSED'].includes(c.status)
  const usesCm = c.standard === 'legacy' || (c.standard === 'core' && c.mintMode !== 'pick')
  const labels: Record<string, string> = {
    PAID: 'Getting storage ready',
    UPLOADING: 'Uploading images and metadata to storage',
    DEPLOYING: usesCm ? 'Deploying your Candy Machine on Solana' : 'Deploying your collection on Solana',
  }
  const pct = c.progressTotal ? Math.min(100, Math.round(((c.progress ?? 0) / c.progressTotal) * 100)) : 0
  return (
    <View style={{ gap: 16 }}>
      <Card style={{ gap: 12, alignItems: 'stretch' }}>
        {live ? (
          <>
            <T style={{ fontSize: 60, textAlign: 'center' }}>🎉</T>
            <T w="bold" style={{ fontSize: 22, textAlign: 'center' }}>
              {c.name} is live!
            </T>
            <Button
              title="Open your collection page"
              onPress={() => router.push({ pathname: '/c/[slug]', params: { slug: c.slug } })}
            />
            <Button
              kind="ghost"
              title="Manage"
              onPress={() => router.push({ pathname: '/manage/[id]', params: { id: c.id } })}
            />
          </>
        ) : (
          <>
            <T style={{ fontSize: 60, textAlign: 'center' }}>{c.status === 'DEPLOYING' ? '🚀' : '📤'}</T>
            <T w="bold" style={{ fontSize: 18, textAlign: 'center' }}>
              {labels[c.status] ?? 'Working…'}
            </T>
            <Bar pct={c.status === 'PAID' ? 2 : pct} />
            <Muted style={{ textAlign: 'center' }}>{c.status === 'PAID' ? 'Starting…' : `${pct}%`}</Muted>
            {c.statusMessage ? <Muted style={{ color: C.down }}>{c.statusMessage}</Muted> : null}
            <Muted style={{ textAlign: 'center' }}>
              This runs on our side; you can close the app and check back from your Dashboard. Big collections take a
              while.
            </Muted>
          </>
        )}
      </Card>
      {!c.banner ? <EditImages c={c} onChanged={onChanged} only="banner" /> : null}
    </View>
  )
}

/** The whole launch flow. `id` resumes one; without it a new collection starts. */
export function CreateWizard({ id: startId }: { id?: string }) {
  const { user, refresh } = useSession()
  const qc = useQueryClient()
  const [id, setId] = useState<string | undefined>(startId)
  const [editing, setEditing] = useState(false)
  const [reupload, setReupload] = useState(false)
  const q = useQuery({
    queryKey: ['setup', id],
    enabled: Boolean(id && user?.wallet),
    queryFn: () => api<Detail>(`/api/collections/${id}`),
    refetchInterval: (query) =>
      ['CHECKING', ...SETUP, 'ENDING'].includes(query.state.data?.collection.status ?? '') ? 3000 : false,
  })
  const c = q.data?.collection ?? null
  const setC = (next: Owned) =>
    qc.setQueryData(['setup', next.id], (d: Detail | undefined) => ({ preview: d?.preview ?? [], collection: next }))

  if (!user?.wallet) {
    return (
      <Card style={{ gap: 12 }}>
        <T w="bold" style={{ fontSize: 20 }}>
          Sign in to launch a collection
        </T>
        <Muted>Upload your art, set your price and go live on Solana.</Muted>
        <Button title="Sign in" onPress={() => router.push('/sign-in')} />
      </Card>
    )
  }
  if (id && q.isLoading) return <Loading label="Loading your collection" />
  if (id && (q.error || !c))
    return <ErrorBox message={q.error ? (q.error as Error).message : 'Not found'} onRetry={() => q.refetch()} />
  const s = c?.status
  const step = !c || editing ? 0 : ['DRAFT', 'CHECKING', 'INVALID'].includes(s!) || reupload ? 1 : s === 'READY' ? 2 : 3
  return (
    <View style={{ gap: 16 }}>
      <Steps step={step} />
      {step === 0 ? (
        <DetailsForm
          key={c?.id ?? 'new'}
          collection={c}
          onSaved={(saved) => {
            setEditing(false)
            setC(saved)
            setId(saved.id)
            void qc.invalidateQueries({ queryKey: ['setup', saved.id] })
            void qc.invalidateQueries({ queryKey: ['my-collections'] })
            // A new creator: Dashboard shows up under Profile → More.
            if (!user?.creator) void refresh()
          }}
          onCancel={c ? () => setEditing(false) : undefined}
        />
      ) : null}
      {step === 1 && c ? (
        <UploadStep
          c={c}
          onChanged={(next) => {
            setReupload(false)
            setC(next)
            void q.refetch()
          }}
          onEdit={() => setEditing(true)}
        />
      ) : null}
      {step === 2 && c ? (
        <ReviewStep
          c={c}
          preview={q.data?.preview ?? []}
          onPaid={() => void q.refetch()}
          onEdit={() => setEditing(true)}
          onReupload={() => setReupload(true)}
          onChanged={setC}
        />
      ) : null}
      {step === 3 && c ? <ProgressStep c={c} onChanged={setC} /> : null}
    </View>
  )
}
