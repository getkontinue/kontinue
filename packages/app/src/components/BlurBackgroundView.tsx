import { Platform, StyleSheet, View } from "react-native"

import { BlurView } from "expo-blur"

import { useTheme } from "@/theme"

export function BlurBackgroundView() {
  const theme = useTheme()

  if (Platform.OS === "web") {
    return (
      <View
        style={[
          StyleSheet.absoluteFillObject,
          {
            backgroundColor: theme.background,
          },
        ]}
      />
    )
  }

  return (
    <BlurView
      tint={theme.appearance === "light" ? "systemChromeMaterialLight" : "systemChromeMaterialDark"}
      intensity={50}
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
