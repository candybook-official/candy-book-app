import { useState } from 'react'
import { Platform, Pressable, View } from 'react-native'
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker'
import * as DocumentPicker from 'expo-document-picker'
import * as ImagePicker from 'expo-image-picker'
import { Button, Muted, T } from '@/components/ui'
import { C } from '@/constants/theme'
import { readText } from '@/lib/upload'

// Small pieces the creator screens share: option cards, a checkbox, date + time, and file pickers.

export function OptionCards<V extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: V; title: string; tag?: string; text: string }[]
  value: V
  onChange: (v: V) => void
}) {
  return (
    <View style={{ gap: 8 }} accessibilityRole="radiogroup">
      {options.map((o) => {
        const on = o.value === value
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={{ padding: 12, borderRadius: 18, borderWidth: on ? 2.5 : 2, borderColor: on ? C.ink : C.border, backgroundColor: on ? C.pinkSoft : C.surface, gap: 4 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2.5, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
                {on ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: C.pinkDeep }} /> : null}
              </View>
              <T w="bold" style={{ flex: 1, fontSize: 16 }}>
                {o.title}
              </T>
              {o.tag ? (
                <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: C.mintSoft }}>
                  <T w="semibold" style={{ fontSize: 11 }}>
                    {o.tag}
                  </T>
                </View>
              ) : null}
            </View>
            <Muted>{o.text}</Muted>
          </Pressable>
        )
      })}
    </View>
  )
}

export function Check({ on, onChange, title, text }: { on: boolean; onChange: (v: boolean) => void; title: string; text?: string }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => onChange(!on)} style={{ flexDirection: 'row', gap: 12, paddingVertical: 4 }}>
      <View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 2.5, borderColor: C.ink, backgroundColor: on ? C.pink : C.surface, alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
        {on ? <T w="bold">✓</T> : null}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T w="semibold">{title}</T>
        {text ? <Muted>{text}</Muted> : null}
      </View>
    </Pressable>
  )
}

/** A date and time (local). Empty = not set. */
export function DateTimeField({ label, value, onChange, hint, empty = 'Not set' }: { label: string; value: Date | null; onChange: (d: Date | null) => void; hint?: string; empty?: string }) {
  const [iosOpen, setIosOpen] = useState(false)
  const open = () => {
    const base = value ?? new Date(Date.now() + 3_600_000)
    if (Platform.OS !== 'android') return setIosOpen(true)
    DateTimePickerAndroid.open({
      value: base,
      mode: 'date',
      minimumDate: new Date(),
      onChange: (e, d) => {
        if (e.type !== 'set' || !d) return
        DateTimePickerAndroid.open({
          value: d,
          mode: 'time',
          onChange: (e2, t) => {
            if (e2.type !== 'set' || !t) return
            const out = new Date(d)
            out.setHours(t.getHours(), t.getMinutes(), 0, 0)
            onChange(out)
          },
        })
      },
    })
  }
  return (
    <View style={{ gap: 6 }}>
      <T w="semibold">{label}</T>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable
          accessibilityRole="button"
          onPress={open}
          style={{ flex: 1, minHeight: 52, borderRadius: 18, borderWidth: 2.5, borderColor: C.ink, backgroundColor: C.surface, paddingHorizontal: 14, justifyContent: 'center' }}
        >
          <T w="semibold" style={{ fontSize: 16, color: value ? C.ink : C.muted }}>
            {value ? value.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : empty}
          </T>
        </Pressable>
        {value ? <Button kind="ghost" small title="Clear" onPress={() => onChange(null)} /> : null}
      </View>
      {hint ? <Muted>{hint}</Muted> : null}
      {iosOpen ? (
        <DateTimePicker
          value={value ?? new Date()}
          mode="datetime"
          minimumDate={new Date()}
          onChange={(_, d) => {
            setIosOpen(false)
            if (d) onChange(d)
          }}
        />
      ) : null}
    </View>
  )
}

/** Picks an image from the phone, cropped to the shape it's shown in. */
export async function pickImage(aspect: [number, number]) {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect, quality: 0.9 })
  if (r.canceled || !r.assets?.[0]) return null
  const a = r.assets[0]
  const type = a.mimeType ?? 'image/jpeg'
  const ext = type.includes('png') ? 'png' : type.includes('webp') ? 'webp' : type.includes('gif') ? 'gif' : 'jpg'
  return { uri: a.uri, ext }
}

/** Picks a file (a zip). */
export async function pickFile(type: string[]) {
  const r = await DocumentPicker.getDocumentAsync({ type, copyToCacheDirectory: true, multiple: false })
  if (r.canceled || !r.assets?.[0]) return null
  return r.assets[0]
}

/** Picks a CSV / text file and returns its text. */
export async function pickCsv() {
  const f = await pickFile(['text/csv', 'text/comma-separated-values', 'text/plain', 'application/vnd.ms-excel', '*/*'])
  if (!f) return null
  return { name: f.name, text: (await readText(f.uri)).trim() }
}
