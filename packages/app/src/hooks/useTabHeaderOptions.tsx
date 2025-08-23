import { Platform } from "react-native"

import type { ExtendedStackNavigationOptions } from "expo-router/build/layouts/StackClient"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { BlurBackgroundView } from "@/components/BlurBackgroundView"
import { useTheme } from "@/theme"

export function useTabHeaderOptions() {
  const theme = useTheme()
  const safeAreaInsets = useSafeAreaInsets()

  const headerOptions = {
    headerShown: true,
    headerStyle: {
      height: 50 + safeAreaInsets.top,
    },
    headerTransparent: true,
    headerBackTitle: "Back",
    headerTitleStyle: {
      fontSize: 18,
      fontWeight: "bold",
      color: theme.grayScale[11],
    },
    headerBackground: () => <BlurBackgroundView />,
  } as ExtendedStackNavigationOptions

  if (Platform.OS === "web") {
    headerOptions.headerLeft = () => null
  }

  return headerOptions
}
