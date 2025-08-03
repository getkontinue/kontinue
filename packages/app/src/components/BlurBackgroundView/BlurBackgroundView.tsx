import { StyleSheet } from "react-native"

import { BlurView } from "expo-blur"

export function BlurBackgroundView() {
  return (
    <BlurView
      tint="systemChromeMaterial"
      intensity={100}
      style={StyleSheet.absoluteFillObject}
      experimentalBlurMethod="dimezisBlurView"
    />
  )
}
