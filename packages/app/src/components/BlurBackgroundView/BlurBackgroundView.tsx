import { StyleSheet } from "react-native"

import { BlurView } from "expo-blur"

import { select } from "@/util/display"

export function BlurBackgroundView() {
  return (
    <BlurView
      tint="systemChromeMaterial"
      intensity={select({
        desktop: 20,
        mobile: 100,
      })}
      style={[
        StyleSheet.absoluteFillObject,
        {
          backgroundColor: "transparent",
        },
      ]}
      experimentalBlurMethod="dimezisBlurView"
    />
  )
}
