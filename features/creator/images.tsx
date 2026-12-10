import { useState } from 'react'
import { View } from 'react-native'
import { Image } from 'expo-image'
import { img } from '@/lib/format'
import { uploadFile } from '@/lib/upload'
import { Button, Card, Muted, SectionTitle, T } from '@/components/ui'
import { pickImage } from '@/features/creator/kit'
import type { Owned } from '@/features/creator/types'
import { C } from '@/constants/theme'
import { formatError } from '@/utils/format-error'

// Cover (square) and banner (3 : 1): pick from the phone, crop to fit, upload.

export function EditImages({ c, onChanged, only }: { c: Owned; onChanged: (c: Owned) => void; only?: 'banner' }) {
  const [busy, setBusy] = useState<'' | 'cover' | 'banner'>('')
  const [pct, setPct] = useState(0)
  const [error, setError] = useState('')
  const change = async (kind: 'cover' | 'banner') => {
    setError('')
    const pick = await pickImage(kind === 'cover' ? [1, 1] : [3, 1]).catch(() => null)
    if (!pick) return
    setBusy(kind)
    setPct(0)
    try {
      const r = await uploadFile<{ collection: Owned }>(`/api/upload/${c.id}?kind=${kind}&ext=${pick.ext}`, pick.uri, setPct)
      onChanged(r.collection)
    } catch (e) {
      setError(formatError(e))
    } finally {
      setBusy('')
    }
  }
  const row = (kind: 'cover' | 'banner') => {
    const src = kind === 'cover' ? c.image : c.banner
    return (
      <View key={kind} style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: kind === 'cover' ? 64 : 120, height: kind === 'cover' ? 64 : 40, borderRadius: 12, overflow: 'hidden', borderWidth: 2, borderColor: C.ink, backgroundColor: C.pinkSoft }}>
            {src ? <Image source={{ uri: img(src)! }} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : null}
          </View>
          <View style={{ flex: 1 }}>
            <T w="semibold">{kind === 'cover' ? 'Cover' : 'Banner'}</T>
            <Muted>{kind === 'cover' ? 'Square. Shown on your page and in Explore.' : 'Wide, 3 : 1. Shown at the top of your page.'}</Muted>
          </View>
        </View>
        <Button
          kind="ghost"
          small
          title={busy === kind ? `Uploading… ${Math.round(pct * 100)}%` : kind === 'cover' ? 'Change cover' : src ? 'Change banner' : 'Add banner'}
          disabled={Boolean(busy)}
          onPress={() => change(kind)}
        />
      </View>
    )
  }
  return (
    <Card style={{ gap: 12 }}>
      <SectionTitle>{only === 'banner' ? 'Banner' : 'Images'}</SectionTitle>
      {only === 'banner' ? null : row('cover')}
      {row('banner')}
      {error ? <T style={{ color: C.down }}>{error}</T> : null}
    </Card>
  )
}
