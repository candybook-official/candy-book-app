import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'
import { usd } from '@/lib/format'
import { Button, Card, Muted, SectionTitle, T } from '@/components/ui'
import { Field, Segmented } from '@/components/kit'
import { Check, DateTimeField, OptionCards, pickCsv } from '@/features/creator/kit'
import { LinksEditor } from '@/features/creator/tools'
import type { Link, Owned } from '@/features/creator/types'
import { AppConfig } from '@/constants/app-config'
import { C } from '@/constants/theme'
import { formatError } from '@/utils/format-error'

// Step 1 of a launch: the collection's details, pricing, mint phases and where the money goes.
// Same fields and rules as the website (the server checks everything and names the first problem).

const HOUR = 3_600_000
const DAY = 86_400_000
const sym = `$${AppConfig.tokenSymbol}`
const MAX_PHASES = 10
const MAX_PAYOUTS = 4
const MAX_REFERRAL = 50

type Gate = 'public' | 'allowlist' | 'nft' | 'token'
type Phase = {
  name: string
  startAt: Date | null
  length: string
  unit: 'hours' | 'days'
  priceUsd: string
  walletLimit: string
  supplyCap: string
  gate: Gate
  allowlist: string | null
  gateCollection: string
  gateMinUsd: string
}
type Form = {
  standard: 'core' | 'legacy' | 'compressed'
  mintMode: 'pick' | 'random'
  pricing: 'curve' | 'fixed'
  escrow: boolean
  curveStartUsd: string
  curveStepPct: string
  links: Link[]
  name: string
  symbol: string
  description: string
  website: string
  x: string
  royaltyPct: string
  maxPerWallet: string
  hidden: boolean
  referralPct: string
  payouts: { wallet: string; pct: string }[]
  phases: Phase[]
}

const GATES: [Gate, string][] = [
  ['public', 'Everyone'],
  ['allowlist', 'Allowlist'],
  ['nft', 'NFT holders'],
  ['token', `${sym} holders`],
]
const STANDARDS = [
  { value: 'core' as const, title: 'Metaplex Core', tag: 'Lower fees', text: 'The current standard. Buyers pay about 0.003 SOL per NFT.' },
  { value: 'legacy' as const, title: 'Metaplex Legacy', text: 'The older standard, supported everywhere. Buyers pay about 0.012 SOL per NFT.' },
  { value: 'compressed' as const, title: 'Compressed NFT', tag: 'Lowest fees', text: 'Almost free to mint. You pay a one-time storage fee up front, sized for your supply.' },
]
const MODES = [
  { value: 'pick' as const, title: 'Buyers pick', text: 'Buyers browse the NFTs still available and choose the one they mint.' },
  { value: 'random' as const, title: 'Random', text: 'Each buyer gets a random NFT from the collection.' },
]
const PRICING = [
  { value: 'curve' as const, title: 'Bonding curve', tag: 'Tradable day one', text: 'The price rises a little with every NFT minted, and the Candybook pool lets holders sell back any time.' },
  { value: 'fixed' as const, title: 'Fixed price', text: 'You set the price of each mint phase.' },
]

const newPhase = (i: number): Phase => ({
  name: i === 0 ? 'Public' : `Phase ${i + 1}`,
  startAt: null,
  length: i === 0 ? '' : '1',
  unit: 'days',
  priceUsd: '5',
  walletLimit: '',
  supplyCap: '',
  gate: 'public',
  allowlist: '',
  gateCollection: '',
  gateMinUsd: '',
})

function emptyForm(): Form {
  return { escrow: false, pricing: 'curve', curveStartUsd: '5', curveStepPct: '2', links: [], standard: 'core', mintMode: 'pick', name: '', symbol: '', description: '', website: '', x: '', royaltyPct: '5', maxPerWallet: '', hidden: false, referralPct: '0', payouts: [], phases: [newPhase(0)] }
}

function formFrom(c: Owned): Form {
  const now = Date.now()
  return {
    standard: c.standard || 'core',
    mintMode: c.mintMode || 'random',
    pricing: c.pricing || 'fixed',
    escrow: Boolean(c.escrow),
    curveStartUsd: c.curveStartUsd != null ? String(c.curveStartUsd) : '5',
    curveStepPct: c.curveStepPct != null ? String(c.curveStepPct) : '2',
    links: (c.links ?? []).map((l) => ({ icon: l.icon ?? null, label: l.label, url: l.url })),
    name: c.name,
    symbol: c.symbol || '',
    description: c.description || '',
    website: c.website || '',
    x: c.x || '',
    royaltyPct: String(c.royaltyPct),
    maxPerWallet: c.maxPerWallet ? String(c.maxPerWallet) : '',
    hidden: Boolean(c.hiddenMint),
    referralPct: String(c.referralPct ?? 0),
    payouts: c.payouts?.length === 1 && c.payouts[0].wallet === c.creator ? [] : (c.payouts ?? []).map((p) => ({ wallet: p.wallet, pct: String(p.pct) })),
    phases: (c.phases ?? []).map((p, i) => {
      const ms = p.endAt ? new Date(p.endAt).getTime() - new Date(p.startAt).getTime() : null
      const inHours = ms != null && (ms < 2 * DAY || ms % DAY !== 0)
      return {
        name: p.name,
        startAt: i === 0 && new Date(p.startAt).getTime() <= now ? null : new Date(p.startAt),
        length: ms == null ? '' : String(inHours ? Math.round((ms / HOUR) * 100) / 100 : ms / DAY),
        unit: inHours ? 'hours' : 'days',
        priceUsd: String(p.priceUsd),
        walletLimit: p.walletLimit ? String(p.walletLimit) : '',
        supplyCap: p.supplyCap ? String(p.supplyCap) : '',
        gate: p.gate,
        allowlist: null, // untouched: keep the saved list
        gateCollection: p.gateCollection || '',
        gateMinUsd: p.gateMinUsd ? String(p.gateMinUsd) : '',
      }
    }),
  }
}

/** Form → request body. A blank start means "now" for the first phase, "right after the previous one" for the others. */
function toBody(f: Form) {
  let prevEnd: Date | null = null
  const phases = f.phases.map((p, i) => {
    const start = p.startAt ?? (i === 0 ? new Date() : prevEnd)
    const blankLen = p.length.trim() === ''
    const len = Number(p.length)
    const end = blankLen || !start ? null : Number.isFinite(len) && len > 0 ? new Date(start.getTime() + len * (p.unit === 'hours' ? HOUR : DAY)) : 'bad'
    prevEnd = end instanceof Date ? end : null
    const out: Record<string, unknown> = {
      name: p.name,
      startAt: p.startAt ? p.startAt.toISOString() : i === 0 ? null : (start?.toISOString() ?? null),
      endAt: end === 'bad' ? 'bad' : end ? end.toISOString() : null,
      priceUsd: p.priceUsd,
      walletLimit: p.walletLimit,
      supplyCap: p.supplyCap,
      gate: p.gate,
      gateCollection: p.gateCollection,
      gateMinUsd: p.gateMinUsd,
    }
    if (p.gate === 'allowlist' && p.allowlist != null) out.allowlist = p.allowlist
    return out
  })
  const { phases: _p, ...rest } = f
  return { ...rest, phases }
}

const dec = (v: string) => v.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1')
const int = (v: string) => v.replace(/\D/g, '')

function CurvePreview({ startUsd, stepPct }: { startUsd: string; stepPct: string }) {
  const start = Math.round(Number(startUsd) * 100)
  const step = Math.round(Number(stepPct) * 100)
  if (!(start > 0) || !(step > 0)) return null
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {[1, 100, 500, 1000].map((n) => (
        <View key={n} style={{ flexGrow: 1, minWidth: '22%', padding: 8, borderRadius: 14, backgroundColor: C.lilacSoft }}>
          <Muted style={{ fontSize: 11 }}>NFT #{n.toLocaleString('en-US')}</Muted>
          <T w="bold">{usd(Math.round(start * (1 + (step / 10000) * (n - 1))) / 100)}</T>
        </View>
      ))}
    </View>
  )
}

function Length({ p, onChange, label, hint }: { p: Phase; onChange: (k: 'length' | 'unit', v: string) => void; label: string; hint: string }) {
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
        <Field style={{ flex: 1 }} label={label} value={p.length} onChangeText={(v) => onChange('length', dec(v))} placeholder="Never" keyboardType="decimal-pad" />
        <Segmented
          style={{ width: 150 }}
          options={[
            ['hours', 'hours'],
            ['days', 'days'],
          ]}
          value={p.unit}
          onChange={(v) => onChange('unit', v)}
        />
      </View>
      <Muted>{hint}</Muted>
    </View>
  )
}

export function DetailsForm({ collection, onSaved, onCancel }: { collection: Owned | null; onSaved: (c: Owned) => void; onCancel?: () => void }) {
  const { user } = useSession()
  const [f, setF] = useState<Form>(() => (collection ? formFrom(collection) : emptyForm()))
  const [advanced, setAdvanced] = useState(() => Boolean(collection && ((collection.phases?.length ?? 0) > 1 || collection.phases?.[0]?.gate !== 'public')))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [refNote, setRefNote] = useState(false)

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }))
  const setPhase = (i: number, k: keyof Phase, v: unknown) => setF((x) => ({ ...x, phases: x.phases.map((p, j) => (j === i ? { ...p, [k]: v } : p)) }))
  const setPayout = (i: number, k: 'wallet' | 'pct', v: string) => setF((x) => ({ ...x, payouts: x.payouts.map((p, j) => (j === i ? { ...p, [k]: v } : p)) }))
  const addPhase = () =>
    setF((x) => {
      const last = x.phases[x.phases.length - 1]
      const phases = last.length.trim() ? x.phases : [...x.phases.slice(0, -1), { ...last, length: '1', unit: 'days' as const }]
      return { ...x, phases: [...phases, newPhase(x.phases.length)] }
    })
  const closePhases = () => {
    setAdvanced(false)
    setF((x) => ({ ...x, phases: [{ ...x.phases[0], name: 'Public', gate: 'public', walletLimit: '', supplyCap: '' }] }))
  }
  const addPayout = () =>
    setF((x) => ({
      ...x,
      payouts: x.payouts.length ? [...x.payouts, { wallet: '', pct: '' }] : [{ wallet: collection?.creator ?? user?.wallet ?? '', pct: '100' }, { wallet: '', pct: '' }],
    }))
  const payoutSum = f.payouts.reduce((s, p) => s + (Number(p.pct) || 0), 0)

  async function save() {
    setBusy(true)
    setError('')
    try {
      const body = toBody(f)
      const r = collection
        ? await api<{ collection: Owned }>(`/api/collections/${collection.id}`, { method: 'PATCH', body })
        : await api<{ collection: Owned }>('/api/collections', { method: 'POST', body })
      onSaved(r.collection)
    } catch (e) {
      setError(formatError(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={{ gap: 16 }}>
      <Card style={{ gap: 12 }}>
        <SectionTitle>Collection</SectionTitle>
        <Field label="Name" value={f.name} onChangeText={(v) => set('name', v.slice(0, 32))} />
        <Field label="Symbol (optional)" note="Letters and numbers" value={f.symbol} onChangeText={(v) => set('symbol', v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10))} autoCapitalize="characters" />
        <Field label="Description" value={f.description} onChangeText={(v) => set('description', v)} multiline />
        <Field label="Website (optional)" value={f.website} onChangeText={(v) => set('website', v.trim())} placeholder="https://" autoCapitalize="none" keyboardType="url" />
        <Field label="X (optional)" value={f.x} onChangeText={(v) => set('x', v.trim())} placeholder="@yourname" autoCapitalize="none" />
        <Field
          label="Royalty on resales (%)"
          note="Paid to your payout wallets on every resale."
          value={f.royaltyPct}
          onChangeText={(v) => set('royaltyPct', Number(dec(v)) > 100 ? '100' : dec(v))}
          keyboardType="decimal-pad"
        />
        <LinksEditor links={f.links} onChange={(links) => set('links', links)} />
        <Muted>You can change the description and all links any time after launch from your Dashboard.</Muted>
        <T w="semibold">NFT standard</T>
        <OptionCards
          options={STANDARDS}
          value={f.standard}
          onChange={(v) =>
            setF((x) => {
              const mintMode = v === 'legacy' ? 'random' : x.standard === 'legacy' ? 'pick' : x.mintMode
              return { ...x, standard: v, mintMode, hidden: v === 'compressed' || mintMode === 'pick' ? false : x.hidden }
            })
          }
        />
        {f.standard !== 'legacy' ? (
          <>
            <T w="semibold">Which NFT does a buyer get?</T>
            <OptionCards options={MODES} value={f.mintMode} onChange={(v) => setF((x) => ({ ...x, mintMode: v, hidden: v === 'pick' ? false : x.hidden }))} />
          </>
        ) : null}
        {f.standard !== 'compressed' && f.mintMode !== 'pick' && f.pricing !== 'curve' ? (
          <Check
            on={f.hidden}
            onChange={(v) => set('hidden', v)}
            title="Hidden mint"
            text="Everyone sees placeholder art (hidden.png in your zip, or the collection image) until you reveal. It reveals automatically when the mint ends, or whenever you choose."
          />
        ) : null}
      </Card>

      <Card style={{ gap: 12 }}>
        <SectionTitle>Pricing</SectionTitle>
        <OptionCards options={PRICING} value={f.pricing} onChange={(v) => setF((x) => ({ ...x, pricing: v, hidden: v === 'curve' ? false : x.hidden }))} />
        {f.pricing === 'curve' ? (
          <>
            <Field label="Starting price" prefix="$" note="What the first NFT costs." value={f.curveStartUsd} onChangeText={(v) => set('curveStartUsd', dec(v))} keyboardType="decimal-pad" />
            <Field
              label="Price step (%)"
              note="Each NFT adds this much of the starting price."
              value={f.curveStepPct}
              onChangeText={(v) => set('curveStepPct', Number(dec(v)) > 100 ? '100' : dec(v))}
              keyboardType="decimal-pad"
            />
            <CurvePreview startUsd={f.curveStartUsd} stepPct={f.curveStepPct} />
          </>
        ) : null}
      </Card>

      {!advanced ? (
        <Card style={{ gap: 12 }}>
          <SectionTitle>Mint</SectionTitle>
          <Muted>Everyone can mint. Buyers pay in {sym} at the live price.</Muted>
          {f.pricing !== 'curve' ? <Field label="Price" prefix="$" note="0 = free" value={f.phases[0].priceUsd} onChangeText={(v) => setPhase(0, 'priceUsd', dec(v))} keyboardType="decimal-pad" /> : null}
          <Field label="Per wallet (optional)" note="Empty = no limit" value={f.maxPerWallet} onChangeText={(v) => set('maxPerWallet', int(v))} keyboardType="number-pad" />
          <DateTimeField label="Starts (optional)" value={f.phases[0].startAt} onChange={(d) => setPhase(0, 'startAt', d)} empty="As soon as it's live" />
          <Length p={f.phases[0]} label="Ends after (optional)" hint="Empty = stays open until sold out or you end it" onChange={(k, v) => setPhase(0, k, v)} />
          <Button kind="ghost" title="Add mint phases" onPress={() => setAdvanced(true)} />
          <Muted>Phases let you run allowlists, holder-only mints or different prices at different times.</Muted>
        </Card>
      ) : (
        <Card style={{ gap: 12 }}>
          <SectionTitle>Mint phases</SectionTitle>
          <Muted>Each phase has its own time, price, limit and who can mint. Phases can overlap. Buyers pay in {sym} at the live price.</Muted>
          <Field label="Max per wallet, all phases (optional)" note="Empty = no overall limit" value={f.maxPerWallet} onChangeText={(v) => set('maxPerWallet', int(v))} keyboardType="number-pad" />
          {f.phases.map((p, i) => (
            <View key={i} style={{ gap: 10, padding: 12, borderRadius: 18, borderWidth: 2, borderColor: C.border, backgroundColor: C.bg }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <T w="bold">Phase {i + 1}</T>
                {f.phases.length > 1 ? (
                  <Pressable onPress={() => setF((x) => ({ ...x, phases: x.phases.filter((_, j) => j !== i) }))} hitSlop={8}>
                    <T w="semibold" style={{ color: C.pinkDeep }}>
                      Remove
                    </T>
                  </Pressable>
                ) : null}
              </View>
              <Field label="Name" value={p.name} onChangeText={(v) => setPhase(i, 'name', v.slice(0, 24))} />
              <T w="semibold">Who can mint</T>
              <Segmented options={GATES} value={p.gate} onChange={(v) => setPhase(i, 'gate', v)} />
              <DateTimeField label="Starts" value={p.startAt} onChange={(d) => setPhase(i, 'startAt', d)} empty={i === 0 ? "As soon as it's live" : 'Right after the previous phase'} />
              <Length p={p} label="Lasts" hint="Empty = no end" onChange={(k, v) => setPhase(i, k, v)} />
              {f.pricing !== 'curve' ? <Field label="Price" prefix="$" note="0 = free" value={p.priceUsd} onChangeText={(v) => setPhase(i, 'priceUsd', dec(v))} keyboardType="decimal-pad" /> : null}
              <Field label="Per wallet (optional)" note="Empty = no limit in this phase" value={p.walletLimit} onChangeText={(v) => setPhase(i, 'walletLimit', int(v))} keyboardType="number-pad" />
              <Field label="Phase supply (optional)" note="Most NFTs this phase can sell" value={p.supplyCap} onChangeText={(v) => setPhase(i, 'supplyCap', int(v))} keyboardType="number-pad" />
              {p.gate === 'nft' ? (
                <Field label="NFT collection address" note="Holders of any NFT in this collection can mint" value={p.gateCollection} onChangeText={(v) => setPhase(i, 'gateCollection', v.trim())} autoCapitalize="none" autoCorrect={false} />
              ) : null}
              {p.gate === 'token' ? <Field label={`Minimum ${sym} held`} prefix="$" note="Checked live when they mint" value={p.gateMinUsd} onChangeText={(v) => setPhase(i, 'gateMinUsd', int(v))} keyboardType="number-pad" /> : null}
              {p.gate === 'allowlist' ? (
                <View style={{ gap: 8 }}>
                  <T w="semibold">Allowlist</T>
                  {p.allowlist == null ? (
                    <>
                      <Muted>{collection?.allowlists?.[i] ? `${collection.allowlists[i]} wallets saved.` : 'No wallets saved yet.'}</Muted>
                      <Button kind="ghost" small title="Replace the list" onPress={() => setPhase(i, 'allowlist', '')} />
                    </>
                  ) : (
                    <>
                      <Field value={p.allowlist} onChangeText={(v) => setPhase(i, 'allowlist', v)} multiline placeholder={'One wallet or .sol name per line\nAdd ,3 after it to give it its own limit'} autoCapitalize="none" autoCorrect={false} />
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <Button
                          kind="ghost"
                          small
                          title="Add a CSV"
                          onPress={async () => {
                            const file = await pickCsv().catch(() => null)
                            if (file) setPhase(i, 'allowlist', file.text)
                          }}
                        />
                        <Muted>{p.allowlist.split(/\r?\n/).filter((l) => l.trim()).length} lines</Muted>
                      </View>
                    </>
                  )}
                </View>
              ) : null}
            </View>
          ))}
          {f.phases.length < MAX_PHASES ? <Button kind="ghost" title="Add a phase" onPress={addPhase} /> : null}
          {f.phases.length === 1 ? <Button kind="ghost" small title="Go back to one simple mint for everyone" onPress={closePhases} /> : null}
        </Card>
      )}

      <Card style={{ gap: 12 }}>
        <SectionTitle>Mint money</SectionTitle>
        {!f.payouts.length ? (
          <>
            <Muted>All mint money goes to your wallet.</Muted>
            <Button kind="ghost" small title="Split it with your team" onPress={addPayout} />
          </>
        ) : (
          <>
            <Muted>Shares of every mint (whole percentages, adding up to 100). Royalties are split the same way.</Muted>
            {f.payouts.map((p, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
                <Field style={{ flex: 1 }} label={i === 0 ? 'Wallet' : undefined} value={p.wallet} onChangeText={(v) => setPayout(i, 'wallet', v.trim())} placeholder="Wallet or .sol name" autoCapitalize="none" autoCorrect={false} />
                <Field style={{ width: 80 }} label={i === 0 ? '%' : undefined} value={p.pct} onChangeText={(v) => setPayout(i, 'pct', int(v).slice(0, 3))} keyboardType="number-pad" />
                <Pressable onPress={() => setF((x) => ({ ...x, payouts: x.payouts.filter((_, j) => j !== i) }))} hitSlop={8} style={{ height: 52, justifyContent: 'center' }} accessibilityLabel="Remove wallet">
                  <T w="bold" style={{ color: C.pinkDeep, fontSize: 18 }}>
                    ✕
                  </T>
                </Pressable>
              </View>
            ))}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              {f.payouts.length < MAX_PAYOUTS ? <Button kind="ghost" small title="Add a wallet" onPress={() => setF((x) => ({ ...x, payouts: [...x.payouts, { wallet: '', pct: '' }] }))} /> : <View />}
              <T w="semibold" style={{ color: payoutSum !== 100 ? C.down : C.up }}>
                Total {payoutSum}%
              </T>
            </View>
          </>
        )}
        <Field
          label="Referral reward (% of mint price)"
          note={refNote ? "That's the highest referral reward, so we set it to the highest." : 'Anyone can share your mint link and earn this share of each mint they bring, paid from your side. 0 = off.'}
          value={f.referralPct}
          onChangeText={(v) => {
            const d = dec(v)
            setRefNote(Number(d) > MAX_REFERRAL)
            set('referralPct', Number(d) > MAX_REFERRAL ? String(MAX_REFERRAL) : d)
          }}
          keyboardType="decimal-pad"
        />
        <Check
          on={f.escrow}
          onChange={(v) => set('escrow', v)}
          title="🛡️ Protected launch"
          text="Candybook holds your share of the mint money and pays it to you in two halves: when the mint ends, and 14 days later. Buyers see a Protected badge, so they know you can't take the money and run."
        />
      </Card>

      {error ? (
        <Card tint={C.pinkSoft}>
          <T w="semibold">{error}</T>
        </Card>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {onCancel ? <Button style={{ flex: 1 }} kind="ghost" title="Cancel" onPress={onCancel} /> : null}
        <Button style={{ flex: 1 }} title={busy ? 'Saving…' : collection ? 'Save' : 'Continue'} disabled={busy || !f.name.trim()} onPress={save} />
      </View>
    </View>
  )
}
