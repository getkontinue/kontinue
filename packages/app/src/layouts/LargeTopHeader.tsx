import type { ReactNode } from "react"
import { Dimensions, View } from "react-native"

import { getDefaultHeaderHeight } from "@react-navigation/elements"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { TopTabsHeight } from "./MaterialTopTabs"

const { width } = Dimensions.get("window")

type LargeTopHeaderProps = {
  headerLeft?: ReactNode
  headerTitle?: ReactNode
  headerRight?: ReactNode
  extendedContent?: ReactNode
}

export function LargeTopHeader({ headerTitle, headerLeft, headerRight, extendedContent }: LargeTopHeaderProps) {
  const safeAreaInsets = useSafeAreaInsets()

  const defaultHeaderHeight = getDefaultHeaderHeight(Dimensions.get("screen"), false, safeAreaInsets.top)

  return (
    <View
      style={{
        flex: 1,
        alignItems: "stretch",
        flexDirection: "column",
        paddingTop: safeAreaInsets.top,
        height: defaultHeaderHeight + TopTabsHeight,
      }}
    >
      <View
        style={{
          height: defaultHeaderHeight - safeAreaInsets.top,
          paddingHorizontal: 16,
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          flexDirection: "row",
        }}
      >
        {headerLeft}
        {headerTitle}
        {headerRight}
      </View>
      <View style={{ flex: 1, width }}>{extendedContent}</View>
    </View>
  )
}
