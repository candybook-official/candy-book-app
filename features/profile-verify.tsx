import { useState } from 'react'
import { View } from 'react-native'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import Clipboard from '@react-native-clipboard/clipboard'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'
import { img } from '@/lib/format'
import { openWeb } from '@/lib/links'
import { Button, Card, Loading, Muted, SectionTitle, T } from '@/components/ui'
import { Field } from '@/components/kit'
import { AppConfig } from '@/constants/app-config'
import { C } from '@/constants/theme'
import { formatError } from '@/utils/format-error'

// Verify your profile with X: post a one-time code, paste the link. Verified creators show "by @handle".

type Own = {
  wallet: string
  verified: boolean
  handle: string | null
  name: string | null
  x: { handle: string; name: string | null; avatar: string | null; followers: number | null } | null
  pending: { handle: string; code: string } | null
}

export function ProfileVerify() {
  const { user, refresh } = useSession()
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['own-profile', user?.wallet], enabled: Boolean(user?.wallet), queryFn: () => api<Own>('/api/profile') })
  const [handle, setHandle] = useState('')
  const [url, setUrl] = useState('')
  const [copied, setCopied] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')
  const p = q.data
  const send = async (body: Record<string, unknown>) => {
    setError('')
    try {
      const next = await api<Own>('/api/profile', { body })
      qc.setQueryData(['own-profile', user?.wallet], next)
      if (body.action === 'check') setUrl('')
      if (body.action === 'unlink') setConfirm(false)
      if (body.action !== 'start') void refresh()
    } catch (e) {
      setError(formatError(e))
    }
  }
  if (!p) return q.isLoading ? <Loading /> : null
  const openProfile = () => router.push({ pathname: '/u/[wallet]', params: { wallet: p.wallet } })
  if (p.verified) {
    return (
      <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 56, height: 56, borderRadius: 28, overflow: 'hidden', borderWidth: 2.5, borderColor: C.ink, backgroundColor: C.lilacSoft, alignItems: 'center', justifyContent: 'center' }}>
            {p.x?.avatar ? <Image source={{ uri: img(p.x.avatar)! }} style={{ width: '100%', height: '100%' }} /> : <T style={{ fontSize: 24 }}>🍬</T>}
          </View>
          <View style={{ flex: 1 }}>
            <T w="bold" style={{ fontSize: 17 }} numberOfLines={1}>
              {p.name || `@${p.handle}`} ✓
            </T>
            <Muted>@{p.handle} · verified</Muted>
          </View>
        </View>
        <Muted>Your collections show &quot;by @{p.handle}&quot;, and anyone can open your profile to see what you&apos;ve launched.</Muted>
        {confirm ? (
          <Card tint={C.pinkSoft} style={{ gap: 8 }}>
            <T w="semibold">Unlink your X account? Your profile stops showing @{p.handle} and the verified badge. To get it back you verify again.</T>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button style={{ flex: 1 }} kind="ghost" small title="Keep it" onPress={() => setConfirm(false)} />
              <Button style={{ flex: 1 }} small title="Yes, unlink" onPress={() => send({ action: 'unlink' })} />
            </View>
          </Card>
        ) : (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button style={{ flex: 1 }} kind="ghost" small title="View profile" onPress={openProfile} />
            <Button style={{ flex: 1 }} kind="ghost" small title="Unlink X" onPress={() => setConfirm(true)} />
          </View>
        )}
        {error ? <T style={{ color: C.down }}>{error}</T> : null}
      </Card>
    )
  }
  const text = p.pending ? `Verifying my Candybook profile ✅ ${p.pending.code}\n${AppConfig.uri}/u/${p.wallet}` : ''
  return (
    <Card style={{ gap: 10 }}>
      <SectionTitle right={<Button kind="ghost" small title="View" onPress={openProfile} />}>✓ Verify your profile</SectionTitle>
      <Muted>Link your X account so buyers know who&apos;s behind your collections. Your @handle shows on everything you launch.</Muted>
      {!p.pending ? (
        <>
          <Field value={handle} onChangeText={setHandle} placeholder="@yourname" autoCapitalize="none" autoCorrect={false} />
          <Button title="Get my code" disabled={!handle.trim()} onPress={() => send({ action: 'start', handle: handle.trim() })} />
        </>
      ) : (
        <>
          <Muted>1. Post this from @{p.pending.handle} (it must include the code):</Muted>
          <Card tint={C.lilacSoft}>
            <T selectable>{text}</T>
          </Card>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button
              style={{ flex: 1 }}
              kind="ghost"
              small
              title={copied ? 'Copied ✓' : 'Copy'}
              onPress={() => {
                Clipboard.setString(text)
                setCopied(true)
                setTimeout(() => setCopied(false), 1500)
              }}
            />
            <Button style={{ flex: 1 }} kind="ghost" small title="Post on X" onPress={() => void openWeb(`https://x.com/intent/post?text=${encodeURIComponent(text)}`)} />
          </View>
          <Muted>2. Paste the link to your post:</Muted>
          <Field value={url} onChangeText={setUrl} placeholder={`https://x.com/${p.pending.handle}/status/…`} autoCapitalize="none" autoCorrect={false} />
          <Button title="Verify" disabled={!url.trim()} onPress={() => send({ action: 'check', url: url.trim() })} />
          <Field value={handle} onChangeText={setHandle} placeholder="Wrong account? Another @username" autoCapitalize="none" autoCorrect={false} />
          <Button kind="ghost" small title="Switch account" disabled={!handle.trim()} onPress={() => send({ action: 'start', handle: handle.trim() })} />
        </>
      )}
      {error ? <T style={{ color: C.down }}>{error}</T> : null}
    </Card>
  )
}
