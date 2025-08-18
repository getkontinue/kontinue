import { Platform } from "react-native"

import { useHeaderHeight } from "@react-navigation/elements"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { select } from "@/util/display"

export function usePlatformScrollInsets() {
  const headerHeight = useHeaderHeight()

  const safeAreaInsets = useSafeAreaInsets()
  const tabBarHeight = Platform.select({
    web: 0,
    default: select({
      mobile: 56 + safeAreaInsets.bottom,
      desktop: 40 + safeAreaInsets.bottom,
    }),
  })

  return {
    top: headerHeight,
    bottom: tabBarHeight,
  }
}
