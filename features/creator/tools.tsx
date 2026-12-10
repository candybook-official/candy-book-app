import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { router } from 'expo-router'
import Clipboard from '@react-native-clipboard/clipboard'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { short, usd } from '@/lib/format'
import { openWeb } from '@/lib/links'
import { downloadAndShare } from '@/lib/upload'
import { Button, Card, Loading, Muted, SectionTitle, T } from '@/components/ui'
import { Field, Segmented } from '@/components/kit'
import { TxSheet, type Job } from '@/features/tx'
import { Check, pickCsv } from '@/features/creator/kit'
import type { Link, Owned } from '@/features/creator/types'
import { AppConfig } from '@/constants/app-config'
import { C } from '@/constants/theme'
import { formatError } from '@/utils/format-error'

// The creator tools for one collection, matching the website's Dashboard → Manage.

const num = (n: number | null | undefined, max = 1) => Number(n ?? 0).toLocaleString('en-US', { maximumFractionDigits: max })
const hours = (h: number | null) => (h == null ? '—' : h < 1 ? `${Math.max(1, Math.round(h * 60))} min` : h < 48 ? `${num(h)} h` : `${num(h / 24)} days`)
const Err = ({ text }: { text: string }) => (text ? <T style={{ color: C.down }}>{text}</T> : null)

export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false)
  return (
    <Button
      kind="ghost"
      small
      title={done ? 'Copied ✓' : label}
      onPress={() => {
        Clipboard.setString(text)
        setDone(true)
        setTimeout(() => setDone(false), 1500)
      }}
    />
  )
}

// ── analytics ──

type AnalyticsData = {
  supply: number
  minted: number
  mint: { volumeUsd: number; minters: number; firstDay: number; soldOutHours: number | null; perHour: number | null }
  secondary: { volumeUsd: number; sales: number; volume7dUsd: number; royaltyUsd: number | null; royaltyTokens: number | null; symbol?: string; daily: { day: string; usd: number }[] }
  holders: { holders: number; unique: number | null; inPool: number; buckets: { label: string; wallets: number }[]; top: { wallet: string; handle?: string | null; count: number; pct: number }[] } | null
}

export function Analytics({ c }: { c: Owned }) {
  const q = useQuery({ queryKey: ['creator-analytics', c.id], queryFn: () => api<AnalyticsData>(`/api/collections/${c.id}/analytics`) })
  const d = q.data
  const tile = (label: string, value: string, sub?: string) => (
    <View key={label} style={{ width: '48%', flexGrow: 1, padding: 10, borderRadius: 16, backgroundColor: C.bg, borderWidth: 2, borderColor: C.border, gap: 2 }}>
      <Muted style={{ fontSize: 12 }}>{label}</Muted>
      <T w="bold" style={{ fontSize: 18 }} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </T>
      {sub ? <Muted style={{ fontSize: 12 }}>{sub}</Muted> : null}
    </View>
  )
  const daily = d?.secondary.daily ?? []
  const top = Math.max(0, ...daily.map((x) => x.usd))
  return (
    <Card style={{ gap: 10 }}>
      <SectionTitle>Analytics</SectionTitle>
      {q.error ? (
        <Err text={(q.error as Error).message} />
      ) : !d ? (
        <Loading label="Counting holders" />
      ) : (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {tile('Holders', d.holders ? num(d.holders.holders, 0) : '—', d.holders?.unique != null ? `${num(d.holders.unique * 100, 0)}% unique` : undefined)}
            {tile('Mint volume', usd(d.mint.volumeUsd), `${num(d.mint.minters, 0)} minters`)}
            {tile('Secondary volume', usd(d.secondary.volumeUsd), `${num(d.secondary.sales, 0)} ${d.secondary.sales === 1 ? 'sale' : 'sales'} · 7d ${usd(d.secondary.volume7dUsd)}`)}
            {tile('Royalties earned', d.secondary.royaltyUsd != null ? usd(d.secondary.royaltyUsd) : '—', d.secondary.royaltyTokens != null ? `${num(d.secondary.royaltyTokens, 0)} $${d.secondary.symbol ?? AppConfig.tokenSymbol}` : undefined)}
            {tile('Minted first day', num(d.mint.firstDay, 0), `of ${num(d.supply, 0)}`)}
            {tile(d.mint.soldOutHours != null ? 'Sold out in' : 'Mint speed', d.mint.soldOutHours != null ? hours(d.mint.soldOutHours) : d.mint.perHour != null ? `${num(d.mint.perHour)}/h` : '—', `${num(d.minted, 0)} / ${num(d.supply, 0)} minted`)}
          </View>
          <Muted>Secondary sales, last 30 days</Muted>
          {top > 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 80, gap: 2 }}>
              {daily.map((x) => (
                <View key={x.day} style={{ flex: 1, height: `${Math.max(4, (x.usd / top) * 100)}%`, backgroundColor: x.usd ? C.lilac : C.border, borderTopLeftRadius: 3, borderTopRightRadius: 3 }} />
              ))}
            </View>
          ) : (
            <Muted>No sales in the last 30 days.</Muted>
          )}
          {d.holders ? (
            <>
              <Muted>How many each holder has</Muted>
              {d.holders.buckets.map((b) => {
                const max = Math.max(1, ...d.holders!.buckets.map((x) => x.wallets))
                return (
                  <View key={b.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Muted style={{ width: 54 }}>{b.label}</Muted>
                    <View style={{ flex: 1, height: 10, borderRadius: 5, backgroundColor: C.border, overflow: 'hidden' }}>
                      <View style={{ width: `${(b.wallets / max) * 100}%`, height: '100%', backgroundColor: C.pink }} />
                    </View>
                    <T w="semibold" style={{ width: 44, textAlign: 'right' }}>
                      {num(b.wallets, 0)}
                    </T>
                  </View>
                )
              })}
              {d.holders.inPool > 0 ? <Muted>{num(d.holders.inPool, 0)} in the pool</Muted> : null}
              <Muted>Top holders</Muted>
              {d.holders.top.map((h, i) => (
                <Pressable key={h.wallet} onPress={() => router.push({ pathname: '/u/[wallet]', params: { wallet: h.wallet } })} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 }}>
                  <T w="semibold">
                    {i + 1}. {h.handle ? `@${h.handle}` : short(h.wallet)}
                  </T>
                  <Muted>
                    {num(h.count, 0)} · {num(h.pct)}%
                  </Muted>
                </Pressable>
              ))}
            </>
          ) : null}
        </>
      )}
    </Card>
  )
}

// ── page details ──

export function LinksEditor({ links, onChange }: { links: Link[]; onChange: (l: Link[]) => void }) {
  const set = (i: number, k: 'label' | 'url', v: string) => onChange(links.map((l, j) => (j === i ? { ...l, [k]: v } : l)))
  return (
    <View style={{ gap: 10 }}>
      <T w="semibold">Extra links</T>
      {links.map((l, i) => (
        <View key={i} style={{ gap: 6, padding: 10, borderRadius: 16, borderWidth: 2, borderColor: C.border }}>
          <Field value={l.label} onChangeText={(v) => set(i, 'label', v.slice(0, 24))} placeholder={l.icon ? `Title (${l.icon})` : 'Title, e.g. Discord'} />
          <Field value={l.url} onChangeText={(v) => set(i, 'url', v.trim())} placeholder="https://" autoCapitalize="none" autoCorrect={false} keyboardType="url" />
          <Button kind="ghost" small title="Remove link" onPress={() => onChange(links.filter((_, j) => j !== i))} />
        </View>
      ))}
      {links.length < 6 ? <Button kind="ghost" small title="+ Add a link" onPress={() => onChange([...links, { icon: null, label: '', url: '' }])} /> : null}
    </View>
  )
}

export function PageDetails({ c, onChanged }: { c: Owned; onChanged: (c: Owned) => void }) {
  const initial = () => ({ description: c.description || '', website: c.website || '', x: c.x || '', links: (c.links ?? []).map((l) => ({ icon: l.icon ?? null, label: l.label, url: l.url })) })
  const [f, setF] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const dirty = JSON.stringify(f) !== JSON.stringify(initial())
  const set = (k: 'description' | 'website' | 'x') => (v: string) => (setF((x) => ({ ...x, [k]: v })), setSaved(false))
  return (
    <Card style={{ gap: 10 }}>
      <SectionTitle>Page details</SectionTitle>
      <Muted>Shown on your collection page. Change them any time.</Muted>
      <Field label="Description" value={f.description} onChangeText={set('description')} multiline />
      <Field label="Website" value={f.website} onChangeText={set('website')} placeholder="https://" autoCapitalize="none" keyboardType="url" />
      <Field label="X" value={f.x} onChangeText={set('x')} placeholder="@yourname" autoCapitalize="none" />
      <LinksEditor links={f.links} onChange={(links) => (setF((x) => ({ ...x, links })), setSaved(false))} />
      <Err text={error} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <Muted>{saved && !dirty ? 'Saved ✓' : dirty ? 'Unsaved changes' : ''}</Muted>
        <Button
          small
          title={busy ? 'Saving…' : 'Save'}
          disabled={busy || !dirty}
          onPress={async () => {
            setBusy(true)
            setError('')
            try {
              const d = await api<{ collection: Owned }>(`/api/collections/${c.id}/details`, { method: 'PATCH', body: f })
              onChanged(d.collection)
              setSaved(true)
            } catch (e) {
              setError(formatError(e))
            } finally {
              setBusy(false)
            }
          }}
        />
      </View>
    </Card>
  )
}

// ── verified badge ──

export function Verify({ c, onChanged }: { c: Owned; onChanged: (c: Owned) => void }) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const handle = /x\.com\/([A-Za-z0-9_]{1,15})\/?$/i.exec(c.x || '')?.[1] ?? null
  const send = async (body: Record<string, unknown>) => {
    setError('')
    try {
      const d = await api<{ collection: Owned }>(`/api/collections/${c.id}/verify`, { body })
      onChanged(d.collection)
    } catch (e) {
      setError(formatError(e))
    }
  }
  if (c.verified) {
    return (
      <Card tint={C.mintSoft} style={{ gap: 6 }}>
        <SectionTitle>✔︎ Verified</SectionTitle>
        <Muted>Your collection shows the verified badge everywhere on Candybook.</Muted>
        {c.verifyTweet ? <Button kind="ghost" small title="Verified by this post" onPress={() => void openWeb(c.verifyTweet!)} /> : null}
        <Muted>Changing the collection&apos;s X account removes the badge until you verify again.</Muted>
      </Card>
    )
  }
  const text = c.verifyCode ? `Verifying ${c.name} on Candybook ✅ ${c.verifyCode}\n${AppConfig.uri}/c/${c.slug}` : ''
  return (
    <Card style={{ gap: 10 }}>
      <SectionTitle>✔︎ Get verified</SectionTitle>
      <Muted>Show buyers this collection is really yours: post a code from your collection&apos;s X account and we&apos;ll check it.</Muted>
      {!handle ? (
        <Muted>Add your X account in Page details first. The post must come from that account.</Muted>
      ) : !c.verifyCode ? (
        <Button title="Get my code" onPress={() => send({ action: 'start' })} />
      ) : (
        <>
          <Muted>1. Post this from @{handle} (the post must include the code):</Muted>
          <Card tint={C.lilacSoft}>
            <T selectable>{text}</T>
          </Card>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <CopyButton text={text} />
            <Button kind="ghost" small title="Post on X" onPress={() => void openWeb(`https://x.com/intent/post?text=${encodeURIComponent(text)}`)} />
          </View>
          <Muted>2. Paste the link to your post:</Muted>
          <Field value={url} onChangeText={setUrl} placeholder={`https://x.com/${handle}/status/…`} autoCapitalize="none" autoCorrect={false} />
          <Button title="Verify" disabled={!url.trim()} onPress={() => send({ action: 'check', url: url.trim() })} />
        </>
      )}
      <Err text={error} />
    </Card>
  )
}

export function Escrow({ c }: { c: Owned }) {
  const e = c.escrowInfo
  if (!c.escrow || !e) return null
  const ended = ['ENDING', 'CLOSED'].includes(c.status)
  return (
    <Card style={{ gap: 8 }}>
      <SectionTitle>🛡️ Protected launch</SectionTitle>
      <Muted>Your share of the mint money is held by Candybook and paid to your payout wallets in two halves: when the mint ends, and 14 days later.</Muted>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {(
          [
            ['Held now', e.held],
            ['Paid to you', e.released],
          ] as const
        ).map(([l, v]) => (
          <View key={l} style={{ flex: 1, padding: 10, borderRadius: 16, backgroundColor: C.bg, borderWidth: 2, borderColor: C.border }}>
            <Muted>{l}</Muted>
            <T w="bold" style={{ fontSize: 18 }} numberOfLines={1} adjustsFontSizeToFit>
              {v}
            </T>
            <Muted>${AppConfig.tokenSymbol}</Muted>
          </View>
        ))}
      </View>
      <Muted>
        {e.stage === 'done'
          ? 'All paid out.'
          : e.stage === 'half'
            ? `First half paid. The rest is paid on ${e.secondAt ? new Date(e.secondAt).toLocaleString() : 'its date'}.`
            : ended
              ? 'The mint has ended: the first half is being paid now.'
              : 'The first half is paid when the mint ends (sold out, time up, or you end it).'}
      </Muted>
    </Card>
  )
}

// ── airdrop ──

type AirdropRow = { id: string; createdAt: string; sent: number; total: number; status: string; error: string | null; refundSignature: string | null; refundLamports: string | null }

export function Airdrop({ c, onDone }: { c: Owned; onDone: () => void }) {
  const [text, setText] = useState('')
  const [note, setNote] = useState('')
  const [job, setJob] = useState<Job | null>(null)
  const hist = useQuery({ queryKey: ['airdrops', c.id], refetchInterval: 8000, queryFn: () => api<{ airdrops: AirdropRow[] }>(`/api/collections/${c.id}/airdrop?page=1&limit=10`) })
  const lines = text.split(/\r?\n/).filter((l) => l.trim()).length
  return (
    <Card style={{ gap: 10 }}>
      <SectionTitle>Airdrop</SectionTitle>
      <Muted>Send NFTs from this collection to any wallets for free (team, giveaways, collabs). You pay each NFT&apos;s rent and network fee in SOL; unused SOL comes back.</Muted>
      {c.status !== 'LIVE' ? (
        <Muted>Airdrops work while the collection is live.</Muted>
      ) : !c.canAirdrop ? (
        <Muted>This collection was launched before airdrops existed.</Muted>
      ) : (
        <>
          <Field value={text} onChangeText={setText} multiline placeholder={'One wallet or .sol name per line\nAdd ,3 to send 3 to that wallet'} autoCapitalize="none" autoCorrect={false} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <Button
              kind="ghost"
              small
              title="Add a CSV"
              onPress={async () => {
                const f = await pickCsv().catch(() => null)
                if (!f) return
                setText((t) => (t.trim() ? `${t.trim()}\n${f.text}` : f.text))
                setNote(`Added ${f.text.split(/\r?\n/).filter((l) => l.trim()).length} lines from ${f.name}.`)
              }}
            />
            <Muted style={{ flex: 1 }}>{lines} lines</Muted>
          </View>
          {note ? <Muted>{note}</Muted> : null}
          <Button
            title="Review airdrop"
            disabled={!lines}
            onPress={() =>
              setJob({
                title: 'Airdrop',
                body: { recipients: text },
                prepareUrl: `/api/collections/${c.id}/airdrop`,
                submitUrl: '/api/airdrop/submit',
                actionLabel: 'Pay and send',
                doneText: 'Paid! The NFTs are being sent now.',
              })
            }
          />
        </>
      )}
      {hist.data?.airdrops.map((h) => (
        <View key={h.id} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, paddingVertical: 4, borderTopWidth: 1, borderColor: C.border }}>
          <View style={{ flex: 1 }}>
            <T>
              {new Date(h.createdAt).toLocaleDateString()} · {h.sent} / {h.total} sent
            </T>
            {h.error ? <Muted>{h.error}</Muted> : null}
          </View>
          <Muted>{h.status === 'DONE' ? 'Done' : h.status.toLowerCase()}</Muted>
        </View>
      ))}
      {job ? (
        <TxSheet
          job={job}
          onClose={(done) => {
            setJob(null)
            if (done) {
              setText('')
              void hist.refetch()
              onDone()
            }
          }}
        />
      ) : null}
    </Card>
  )
}

export function Snapshot({ c }: { c: Owned }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <Card style={{ gap: 8 }}>
      <SectionTitle>Holder snapshot</SectionTitle>
      <Muted>Everyone who holds an NFT from this collection right now, with how many they hold (CSV). Handy for rewards and allowlists.</Muted>
      <Button
        kind="ghost"
        title={busy ? 'Taking snapshot…' : 'Download snapshot'}
        disabled={busy || !c.collectionAddress}
        onPress={async () => {
          setBusy(true)
          setError('')
          try {
            await downloadAndShare(`/api/collections/${c.id}/snapshot`, `${c.slug}-holders.csv`)
          } catch (e) {
            setError(formatError(e))
          } finally {
            setBusy(false)
          }
        }}
      />
      <Err text={error} />
    </Card>
  )
}

type Announcement = { id: number; title: string; at: string; sent: number }

export function Announcements({ c }: { c: Owned }) {
  const q = useQuery({ queryKey: ['announcements', c.id], queryFn: () => api<{ announcements: Announcement[] }>(`/api/collections/${c.id}/announcements`) })
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  return (
    <Card style={{ gap: 10 }}>
      <SectionTitle>Updates to holders</SectionTitle>
      <Muted>Every holder with a Candybook account gets it in their notifications, and it shows on your collection page.</Muted>
      <Field label="Title" value={title} onChangeText={(v) => (setTitle(v.slice(0, 120)), setSent(false))} placeholder="Holder snapshot on Friday" />
      <Field label="Message (optional)" value={body} onChangeText={(v) => setBody(v.slice(0, 1000))} multiline />
      <Field label="Link (optional)" value={url} onChangeText={(v) => setUrl(v.trim().slice(0, 300))} placeholder="https://…" autoCapitalize="none" keyboardType="url" />
      <Err text={error} />
      {sent ? <Muted>Sent. Holders get it within a minute or two.</Muted> : null}
      <Button
        title="Post update"
        disabled={title.trim().length < 3 || !c.collectionAddress}
        onPress={async () => {
          setError('')
          try {
            await api(`/api/collections/${c.id}/announcements`, { body: { title, body, url } })
            setTitle('')
            setBody('')
            setUrl('')
            setSent(true)
            void q.refetch()
          } catch (e) {
            setError(formatError(e))
          }
        }}
      />
      {q.data?.announcements.map((a) => (
        <View key={a.id} style={{ paddingVertical: 4, borderTopWidth: 1, borderColor: C.border }}>
          <T w="semibold">{a.title}</T>
          <Muted>
            {new Date(a.at).toLocaleString()} · {a.sent ? `${num(a.sent, 0)} notified` : 'sending…'}
          </Muted>
        </View>
      ))}
    </Card>
  )
}

export function AllowlistSnapshot({ c, onDone }: { c: Owned; onDone: () => void }) {
  const phases = (c.phases ?? []).filter((p) => p.gate === 'allowlist' && p.state !== 'ended')
  const [phase, setPhase] = useState<number>(phases[0]?.idx ?? 0)
  const [source, setSource] = useState<'collection' | 'dao'>('collection')
  const [from, setFrom] = useState('')
  const [minHeld, setMinHeld] = useState('1')
  const [limit, setLimit] = useState('')
  const [replace, setReplace] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ added: number; total: number; phase: string } | null>(null)
  return (
    <Card style={{ gap: 10 }}>
      <SectionTitle>Allowlist from a snapshot</SectionTitle>
      {!phases.length ? (
        <Muted>Add an allowlist phase to this collection first. Then you can fill it from another collection&apos;s holders or the DAO.</Muted>
      ) : (
        <>
          <Muted>Adds every holder of another collection (or every wallet in the DAO&apos;s latest vote snapshot) to an allowlist phase.</Muted>
          {phases.length > 1 ? <Segmented options={phases.map((p) => [p.idx, p.name] as [number, string])} value={phase} onChange={setPhase} /> : <Muted>Phase: {phases[0].name}</Muted>}
          <Segmented
            options={[
              ['collection', 'Holders of a collection'],
              ['dao', 'DAO snapshot'],
            ]}
            value={source}
            onChange={setSource}
          />
          {source === 'collection' ? <Field label="Collection" value={from} onChangeText={setFrom} placeholder="Candybook link, slug or address" autoCapitalize="none" autoCorrect={false} /> : null}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Field style={{ flex: 1 }} label="Holding at least" value={minHeld} onChangeText={(v) => setMinHeld(v.replace(/\D/g, '').slice(0, 5))} keyboardType="number-pad" />
            <Field style={{ flex: 1 }} label="Mints each" value={limit} onChangeText={(v) => setLimit(v.replace(/\D/g, '').slice(0, 5))} placeholder="Phase limit" keyboardType="number-pad" />
          </View>
          <Check on={replace} onChange={setReplace} title="Replace the phase's current allowlist" text="Otherwise these wallets are added to it." />
          <Err text={error} />
          {result ? (
            <Muted>
              Done: {num(result.added, 0)} new wallets, {num(result.total, 0)} on {result.phase}&apos;s allowlist now.
            </Muted>
          ) : null}
          <Button
            title="Add to the allowlist"
            disabled={source === 'collection' && !from.trim()}
            onPress={async () => {
              setError('')
              setResult(null)
              try {
                const d = await api<{ added: number; total: number; phase: string }>(`/api/collections/${c.id}/allowlist-snapshot`, {
                  body: { phase, source, from, minHeld, walletLimit: limit || null, mode: replace ? 'replace' : 'add' },
                })
                setResult(d)
                onDone()
              } catch (e) {
                setError(formatError(e))
              }
            }}
          />
        </>
      )}
    </Card>
  )
}

export function Share({ c }: { c: Owned }) {
  const page = `${AppConfig.uri}/c/${c.slug}`
  const iframe = `<iframe src="${AppConfig.uri}/embed/${c.slug}" width="340" height="460" style="border:0;border-radius:24px" title="${c.name.replace(/"/g, '')} mint"></iframe>`
  return (
    <Card style={{ gap: 10 }}>
      <SectionTitle>Share and embed</SectionTitle>
      <Muted>Mint page</Muted>
      <T selectable w="semibold">
        {page}
      </T>
      <CopyButton text={page} label="Copy link" />
      {c.referralPct > 0 ? <Muted>Referrals are on ({c.referralPct}%): anyone signed in gets their own link on your mint page.</Muted> : null}
      <Muted>Mint card for your website</Muted>
      <Card tint={C.lilacSoft}>
        <T selectable style={{ fontSize: 12 }}>
          {iframe}
        </T>
      </Card>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <CopyButton text={iframe} label="Copy card" />
        <Button kind="ghost" small title="Preview" onPress={() => void openWeb(`/embed/${c.slug}`)} />
      </View>
    </Card>
  )
}
