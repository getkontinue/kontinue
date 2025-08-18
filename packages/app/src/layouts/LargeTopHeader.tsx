import type { ReactNode } from "react"
import { Dimensions, View } from "react-native"

import { KText } from "@/components/ui"
import { constants } from "@/theme"

const { width } = Dimensions.get("window")

type LargeTopHeaderProps = {
  title: ReactNode
  children?: ReactNode
}

export function LargeTopHeader({ title, children }: LargeTopHeaderProps) {
  return (
    <View style={{ flex: 1, alignItems: "flex-start", marginTop: constants.spacing[2] }}>
      <View style={{ marginTop: constants.spacing[0] }}>
        <KText
          style={{
            fontSize: 18,
            fontWeight: "bold",
          }}
        >
          {title}
        </KText>
      </View>
      <View style={{ flex: 1, position: "absolute", top: 43, left: -16, width: width }}>{children}</View>
    </View>
  )
}
