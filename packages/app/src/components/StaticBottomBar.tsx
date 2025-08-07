import type { ReactNode } from "react"
import { View } from "react-native"

import { useSafeAreaInsets } from "react-native-safe-area-context"

import { constants } from "@/theme"

import { BlurBackgroundView } from "./BlurBackgroundView"

type StaticBottomBarProps = {
  children: ReactNode
}

export const StaticBottomHeight = 40

export function StaticBottomBar({ children }: StaticBottomBarProps) {
  const safeAreaInsets = useSafeAreaInsets()

  return (
    <View
      style={{
        position: "absolute",
        bottom: 0,
        left: 0,
        right: 0,
        height: safeAreaInsets.bottom + StaticBottomHeight,
        padding: constants.spacing[2],
      }}
    >
      <BlurBackgroundView />
      {children}
    </View>
  )
}
