import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { Button, Card, ErrorBox, Loading, Muted, SectionTitle, T } from '@/components/ui'
import { Field } from '@/components/kit'
import { C } from '@/constants/theme'
import { formatError } from '@/utils/format-error'

// Email notifications (same as the website's): add and confirm an address, pick what to get, or stop.

type Settings = { available: boolean; email: string | null; pending: string | null; kinds: { kind: string; label: string; on: boolean }[] }

export function EmailSettings() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['email-settings'], queryFn: () => api<Settings>('/api/me/email') })
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [changing, setChanging] = useState(false)
  const [error, setError] = useState('')
  const s = q.data
  const post = async (body: Record<string, unknown>) => {
    setError('')
    try {
      const next = await api<Settings>('/api/me/email', { body })
      qc.setQueryData(['email-settings'], next)
      return true
    } catch (e) {
      setError(formatError(e))
      return false
    }
  }
  let body
  if (q.isLoading) body = <Loading />
  else if (q.error || !s) body = <ErrorBox message={q.error ? (q.error as Error).message : 'Not available'} onRetry={() => q.refetch()} />
  else if (!s.available) body = <Muted>Email notifications aren&apos;t available yet. The bell still shows everything.</Muted>
  else if (s.pending && !changing)
    body = (
      <View style={{ gap: 10 }}>
        <Muted>We sent a code to {s.pending}.</Muted>
        <Field label="Code" value={code} onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))} placeholder="000000" keyboardType="number-pad" autoComplete="one-time-code" />
        <Button kind="lilac" title="Confirm" disabled={code.length !== 6} onPress={async () => (await post({ action: 'verify', code })) && setCode('')} />
        <Button kind="ghost" small title="Use another email" onPress={() => (setChanging(true), setEmail(''))} />
      </View>
    )
  else if (changing || !s.email)
    body = (
      <View style={{ gap: 10 }}>
        <Field label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        <Button kind="lilac" title="Send me a code" disabled={!/.+@.+\..+/.test(email)} onPress={async () => (await post({ action: 'start', email })) && setChanging(false)} />
        {changing ? <Button kind="ghost" small title="Keep my current email" onPress={() => setChanging(false)} /> : null}
      </View>
    )
  else
    body = (
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <T w="semibold" style={{ flex: 1 }} numberOfLines={1}>
            {s.email}
          </T>
          <Button kind="ghost" small title="Change" onPress={() => (setChanging(true), setEmail(''))} />
        </View>
        <Muted>Email me about:</Muted>
        {s.kinds.map((k) => (
          <Pressable
            key={k.kind}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: k.on }}
            onPress={() => void post({ action: 'prefs', kinds: s.kinds.filter((x) => (x.kind === k.kind ? !x.on : x.on)).map((x) => x.kind) })}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}
          >
            <View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 2.5, borderColor: C.ink, backgroundColor: k.on ? C.pink : C.surface, alignItems: 'center', justifyContent: 'center' }}>
              {k.on ? <T w="bold">✓</T> : null}
            </View>
            <T style={{ flex: 1 }}>{k.label}</T>
          </Pressable>
        ))}
        <Button kind="ghost" small title="Stop emails and forget my address" onPress={() => void post({ action: 'remove' })} />
      </View>
    )
  return (
    <Card style={{ gap: 10 }}>
      <SectionTitle>Email notifications</SectionTitle>
      {body}
      {error ? <T w="semibold" style={{ color: C.down }}>{error}</T> : null}
    </Card>
  )
}
