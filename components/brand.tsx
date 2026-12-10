import Svg, { ClipPath, Defs, Path, Rect, G } from 'react-native-svg'
import { View } from 'react-native'
import { T } from '@/components/ui'
import { C } from '@/constants/theme'

/** The Candybook candy mark. */
export function Mark({ width = 64 }: { width?: number }) {
  return (
    <Svg width={width} height={(width * 120) / 200} viewBox="0 0 200 120">
      <Defs>
        <ClipPath id="body">
          <Rect x="52" y="22" width="96" height="76" rx="14" />
        </ClipPath>
      </Defs>
      <Path
        d="M56 46 L20 26 Q10 60 20 94 L56 74 Z"
        fill={C.lilac}
        stroke={C.ink}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <Path
        d="M144 46 L180 26 Q190 60 180 94 L144 74 Z"
        fill={C.lilac}
        stroke={C.ink}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <Rect x="52" y="22" width="96" height="76" rx="14" fill={C.pink} />
      <G clipPath="url(#body)">
        <Path d="M58 112 L104 8 M84 112 L130 8 M110 112 L156 8" stroke="#FFC2DD" strokeWidth="9" />
      </G>
      <Path d="M66 22 H70 V98 H66 A14 14 0 0 1 52 84 V36 A14 14 0 0 1 66 22 Z" fill={C.pinkDeep} />
      <Rect x="52" y="22" width="96" height="76" rx="14" fill="none" stroke={C.ink} strokeWidth="4" />
    </Svg>
  )
}

export function Wordmark({ size = 28 }: { size?: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Mark width={size * 1.9} />
      <T w="bold" style={{ fontSize: size, letterSpacing: -0.5 }}>
        candy
        <T w="bold" style={{ fontSize: size, color: C.pinkDeep }}>
          book
        </T>
      </T>
    </View>
  )
}
