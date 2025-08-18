import { Platform } from "react-native"

import type { ExtendedStackNavigationOptions } from "expo-router/build/layouts/StackClient"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { BlurBackgroundView } from "@/components/BlurBackgroundView"
import { KText } from "@/components/ui"

export function useTabHeaderOptions() {
  const safeAreaInsets = useSafeAreaInsets()

  const headerOptions = {
    headerShown: true,
    headerStyle: {
      height: 50 + safeAreaInsets.top,
    },
    headerTransparent: true,
    headerBackTitle: "Back",
    headerTitle: (props) => {
      return (
        <KText
          style={{
            fontSize: 18,
            fontWeight: "bold",
          }}
        >
          {props.children}
        </KText>
      )
    },
    headerBackground: () => <BlurBackgroundView />,
  } as ExtendedStackNavigationOptions

  if (Platform.OS === "web") {
    headerOptions.headerLeft = () => null
  }

  return headerOptions
}
