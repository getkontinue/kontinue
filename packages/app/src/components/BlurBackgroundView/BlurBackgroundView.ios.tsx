import { type Animated, type StyleProp, StyleSheet, type ViewStyle } from "react-native"

import { BlurView } from "expo-blur"

type BlurBackgroundViewProps = {
  style?: ViewStyle | Animated.WithAnimatedValue<StyleProp<ViewStyle>>
  children?: React.ReactNode
}

export function BlurBackgroundView(props: BlurBackgroundViewProps) {
  return (
    <BlurView
      // System chrome material automatically adapts to the system's theme
      // and matches the native tab bar appearance on iOS.
      tint="systemChromeMaterial"
      intensity={100}
      style={StyleSheet.absoluteFill}
    >
      {props?.children}
    </BlurView>
  )
}
