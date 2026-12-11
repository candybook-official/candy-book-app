import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { router } from 'expo-router'
import Svg, { Path } from 'react-native-svg'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'
import { useNeedSignIn } from '@/lib/need'
import { short, usd } from '@/lib/format'
import { openWeb } from '@/lib/links'
import { Button, Card, Loading, Muted, T } from '@/components/ui'
import { Field, Segmented, Sheet } from '@/components/kit'
import { Pill } from '@/features/collection/shared'
import { brandIcon } from '@/constants/brand-icons'
import { C } from '@/constants/theme'
import { formatError } from '@/utils/format-error'

// A collection's header bits: links, a description that folds, and the pills (creator, on-chain, watch,
// remind me, price alert, report), the same as the website.

export type Link = { icon: string | null; label: string; url: string }
export const STANDARD_LABEL: Record<string, string> = {
  core: 'Metaplex Core',
  legacy: 'Metaplex Legacy',
  compressed: 'Compressed',
  pnft: 'Programmable NFT',
}

function LinkIcon({ id }: { id: string }) {
  const b = brandIcon(id)
  if (!b) return <T style={{ fontSize: 17 }}>🌐</T>
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Path d={b.path} fill={C.ink} />
    </Svg>
  )
}

export function Links({ website, x, links }: { website?: string | null; x?: string | null; links?: Link[] }) {
  const icons: { id: string; title: string; url: string }[] = []
  const texts: Link[] = []
  if (website) icons.push({ id: 'web', title: 'Website', url: website })
  if (x) icons.push({ id: 'x', title: 'X', url: x })
  for (const l of links ?? []) {
    if (l.icon) icons.push({ id: l.icon, title: l.label || brandIcon(l.icon)?.title || 'Link', url: l.url })
    else texts.push(l)
  }
  if (!icons.length && !texts.length) return null
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {icons.map((l, i) => (
        <Pressable
          key={`${l.url}-${i}`}
          accessibilityRole="link"
          accessibilityLabel={l.title}
          onPress={() => void openWeb(l.url)}
          style={({ pressed }) => ({
            width: 40,
            height: 40,
            borderRadius: 20,
            borderWidth: 2,
            borderColor: C.ink,
            backgroundColor: pressed ? C.pinkSoft : C.surface,
            alignItems: 'center',
            justifyContent: 'center',
          })}
        >
          <LinkIcon id={l.id} />
        </Pressable>
      ))}
      {texts.map((l, i) => (
        <Pill key={`${l.url}-t${i}`} label={`🌐 ${l.label}`} onPress={() => void openWeb(l.url)} />
      ))}
    </View>
  )
}

/** Up to 3 lines, with "Read more" when it's longer. */
export function Description({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  const [long, setLong] = useState(false)
  return (
    <View style={{ gap: 4 }}>
      <T
        style={{ color: C.muted, fontSize: 15 }}
        numberOfLines={open ? undefined : 3}
        onTextLayout={(e) => !open && setLong(e.nativeEvent.lines.length >= 3)}
      >
        {text}
      </T>
      {long || open ? (
        <Pressable onPress={() => setOpen((o) => !o)} hitSlop={6}>
          <T w="semibold" style={{ color: C.pinkDeep }}>
            {open ? 'Show less' : 'Read more'}
          </T>
        </Pressable>
      ) : null}
    </View>
  )
}

export function WatchPill({ collectionId }: { collectionId: string }) {
  const { user } = useSession()
  const need = useNeedSignIn()
  const qc = useQueryClient()
  const q = useQuery({
    queryKey: ['watch', collectionId, user?.wallet],
    enabled: Boolean(user?.wallet),
    queryFn: () => api<{ watched: boolean }>(`/api/watchlist?c=${collectionId}`),
  })
  const on = Boolean(q.data?.watched)
  return (
    <Pill
      on={on}
      label={on ? '★ Watching' : '☆ Watch'}
      onPress={() =>
        need(async () => {
          qc.setQueryData(['watch', collectionId, user?.wallet], { watched: !on })
          await api('/api/watchlist', { body: { collectionId, watch: !on } }).catch(() => undefined)
          qc.invalidateQueries({ queryKey: ['watchlist'] })
        })
      }
    />
  )
}

export function RemindPill({ collectionId }: { collectionId: string }) {
  const { user } = useSession()
  const need = useNeedSignIn()
  const qc = useQueryClient()
  const key = ['reminder', collectionId, user?.wallet]
  const q = useQuery({
    queryKey: key,
    enabled: Boolean(user?.wallet),
    queryFn: () => api<{ reminder: boolean }>(`/api/reminders?c=${encodeURIComponent(collectionId)}`),
  })
  const on = Boolean(q.data?.reminder)
  return (
    <Pill
      on={on}
      label={on ? '🔔 Reminder set' : '🔔 Remind me'}
      onPress={() =>
        need(async () => {
          const d = await api<{ reminder: boolean }>('/api/reminders', { body: { collectionId, on: !on } }).catch(
            () => null,
          )
          if (d) qc.setQueryData(key, { reminder: Boolean(d.reminder) })
        })
      }
    />
  )
}

type Alert = {
  id: number
  kind: 'floor' | 'rank'
  usd: number | null
  maxRank: number | null
  active: boolean
  firedAt: string | null
}

function AlertsSheet({ c, onClose }: { c: { id: string; name: string }; onClose: () => void }) {
  const q = useQuery({
    queryKey: ['alerts', c.id],
    queryFn: () => api<{ alerts: Alert[] }>(`/api/alerts?c=${encodeURIComponent(c.id)}`),
  })
  const [kind, setKind] = useState<'floor' | 'rank'>('floor')
  const [price, setPrice] = useState('')
  const [rank, setRank] = useState('')
  const [error, setError] = useState('')
  const call = async (body: Record<string, unknown>) => {
    setError('')
    try {
      await api('/api/alerts', { body })
      if (body.action === 'add') {
        setPrice('')
        setRank('')
      }
      void q.refetch()
    } catch (e) {
      setError(formatError(e))
    }
  }
  const ready = kind === 'floor' ? Number(price) > 0 : Number(rank) >= 1
  return (
    <Sheet title={`Alerts for ${c.name}`} onClose={onClose}>
      <Muted>The bell tells you when it happens. Alerts also add the collection to your watchlist.</Muted>
      {q.isLoading ? (
        <Loading />
      ) : q.data?.alerts.length ? (
        q.data.alerts.map((a) => (
          <View
            key={a.id}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              paddingVertical: 4,
              opacity: a.active ? 1 : 0.6,
            }}
          >
            <T style={{ flex: 1 }}>
              {a.kind === 'floor'
                ? `Floor at ${usd(a.usd ?? 0)} or less`
                : `New listing of rank #${a.maxRank} or better${a.usd != null ? ` at ${usd(a.usd)} or less` : ''}`}
              {!a.active ? (a.firedAt ? ' · done' : ' · off') : ''}
            </T>
            <Button
              kind="ghost"
              small
              title={a.active ? 'Pause' : 'Turn on'}
              onPress={() => call({ action: 'switch', id: a.id, on: !a.active })}
            />
            <Button kind="ghost" small title="✕" onPress={() => call({ action: 'remove', id: a.id })} />
          </View>
        ))
      ) : (
        <Muted>No alerts yet.</Muted>
      )}
      <Segmented
        options={[
          ['floor', 'Floor drops'],
          ['rank', 'Rare listing'],
        ]}
        value={kind}
        onChange={setKind}
      />
      {kind === 'rank' ? (
        <Field
          label="Rarity rank or better"
          value={rank}
          onChangeText={(v) => setRank(v.replace(/\D/g, '').slice(0, 7))}
          placeholder="e.g. 100"
          keyboardType="number-pad"
        />
      ) : null}
      <Field
        label={kind === 'floor' ? 'Tell me when the floor is at or below' : 'Price at or below (optional)'}
        prefix="$"
        value={price}
        onChangeText={(v) => setPrice(v.replace(/[^0-9.]/g, '').slice(0, 10))}
        placeholder="0.00"
        keyboardType="decimal-pad"
      />
      {error ? <T style={{ color: C.down }}>{error}</T> : null}
      <Button
        title="Add alert"
        disabled={!ready}
        onPress={() =>
          call({ action: 'add', collectionId: c.id, kind, usd: price || null, maxRank: kind === 'rank' ? rank : null })
        }
      />
    </Sheet>
  )
}

export function AlertPill({ c }: { c: { id: string; name: string } }) {
  const need = useNeedSignIn()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Pill label="🔔 Price alert" onPress={() => need(() => setOpen(true))} />
      {open ? <AlertsSheet c={c} onClose={() => setOpen(false)} /> : null}
    </>
  )
}

const REASONS: [string, string][] = [
  ['copy', 'A copy of another collection'],
  ['scam', 'A scam or fake project'],
  ['stolen', 'Stolen art'],
  ['offensive', 'Offensive content'],
  ['other', 'Something else'],
]

export function ReportPill({ c }: { c: { id: string; name: string } }) {
  const need = useNeedSignIn()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [details, setDetails] = useState('')
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  return (
    <>
      <Pill label="⚑ Report" onPress={() => need(() => setOpen(true))} />
      {open ? (
        <Sheet title={`Report ${c.name}`} onClose={() => setOpen(false)}>
          {done ? (
            <>
              <T>Thanks. The Candybook team will take a look.</T>
              <Button title="Done" onPress={() => setOpen(false)} />
            </>
          ) : (
            <>
              {REASONS.map(([k, label]) => (
                <Pressable
                  key={k}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: reason === k }}
                  onPress={() => setReason(k)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}
                >
                  <View
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 11,
                      borderWidth: 2.5,
                      borderColor: C.ink,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {reason === k ? (
                      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: C.pinkDeep }} />
                    ) : null}
                  </View>
                  <T>{label}</T>
                </Pressable>
              ))}
              <Field
                label={`Details${reason === 'other' ? '' : ' (optional)'}`}
                value={details}
                onChangeText={(v) => setDetails(v.slice(0, 1000))}
                multiline
                placeholder="Links to the original, what you noticed…"
              />
              {error ? <T style={{ color: C.down }}>{error}</T> : null}
              <Button
                title="Send report"
                disabled={!reason || (reason === 'other' && !details.trim())}
                onPress={async () => {
                  setError('')
                  try {
                    await api('/api/reports', { body: { collectionId: c.id, reason, details } })
                    setDone(true)
                  } catch (e) {
                    setError(formatError(e))
                  }
                }}
              />
            </>
          )}
        </Sheet>
      ) : null}
    </>
  )
}

/** The creator's latest updates. */
export function Updates({ slug }: { slug: string }) {
  const q = useQuery({
    queryKey: ['updates', slug],
    queryFn: () =>
      api<{ announcements: { id: number; title: string; body: string | null; url: string | null; at: string }[] }>(
        `/api/c/${encodeURIComponent(slug)}/updates`,
        { auth: false },
      ),
  })
  const list = q.data?.announcements ?? []
  if (!list.length) return null
  return (
    <Card style={{ gap: 10 }}>
      <T w="bold" style={{ fontSize: 20 }}>
        Updates from the creator
      </T>
      {list.map((a) => (
        <View key={a.id} style={{ gap: 2, paddingTop: 8, borderTopWidth: 1, borderColor: C.border }}>
          <Muted style={{ fontSize: 12 }}>
            {new Date(a.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
          </Muted>
          <T w="bold">{a.title}</T>
          {a.body ? <Muted>{a.body}</Muted> : null}
          {a.url ? (
            <Pressable onPress={() => void openWeb(a.url!)}>
              <T style={{ color: C.pinkDeep }} numberOfLines={1}>
                {a.url.replace(/^https:\/\//, '')}
              </T>
            </Pressable>
          ) : null}
        </View>
      ))}
    </Card>
  )
}

export const creatorLabel = (creator: string, profile: { handle: string } | null | undefined) =>
  profile ? `by @${profile.handle} ✓` : `by ${short(creator)}`
export const openCreator = (wallet: string) => router.push({ pathname: '/u/[wallet]', params: { wallet } })
