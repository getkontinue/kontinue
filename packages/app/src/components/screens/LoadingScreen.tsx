import { StyleSheet, View } from "react-native"

import { Image } from "expo-image"

import { KText } from "@/components/ui"
import { useTheme } from "@/theme"

const LogoBlack = require("@/assets/images/logo/black_alpha/256.png")
const LogoWhite = require("@/assets/images/logo/white_alpha/256.png")

export function LoadingScreen() {
  const theme = useTheme()

  return (
    <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
      <Image source={theme.appearance === "light" ? LogoBlack : LogoWhite} style={styles.logo} contentFit="contain" />
      <KText>Loading...</KText>
    </View>
  )
}

const styles = StyleSheet.create({
  logo: {
    width: 120,
    height: 120,
  },
})
