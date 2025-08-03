import { DefaultTheme, ThemeProvider as RNNProvider } from "@react-navigation/native"
import { Stack } from "expo-router"
import { StatusBar } from "expo-status-bar"
import "react-native-reanimated"

import { useMemo } from "react"

import { useFonts } from "expo-font"

import { LoadingScreen } from "@/components/screens/LoadingScreen"
import { useMe } from "@/hooks/useMe"
import { useTheme } from "@/theme"

export const unstable_settings = {
  initialRouteName: "(drawer)",
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    SpaceMono: require("@/assets/fonts/SpaceMono-Regular.ttf"),
  })
  const theme = useTheme()
  const rnTheme = useMemo(
    () => ({
      dark: false,
      colors: {
        primary: theme.accentScale[7],
        background: theme.background,
        card: theme.accentSurface,
        text: theme.grayScale[10],
        border: theme.grayScaleAlpha[7],
        notification: theme.accentScale[10],
      },
      fonts: DefaultTheme.fonts,
    }),
    [theme],
  )

  const me = useMe()

  if (!fontsLoaded || me.isAuthLoading) {
    return <LoadingScreen />
  }

  return (
    <RNNProvider value={rnTheme}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={me.isAuthenticated}>
          <Stack.Screen name="(drawer)" />
        </Stack.Protected>
        <Stack.Protected guard={!me.isAuthenticated}>
          <Stack.Screen name="auth" />
        </Stack.Protected>
      </Stack>
      <StatusBar style="auto" backgroundColor={theme.background} />
    </RNNProvider>
  )
}
