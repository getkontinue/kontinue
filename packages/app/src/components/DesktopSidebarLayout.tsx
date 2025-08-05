import { Children } from "react"
import { View } from "react-native"

import { useTheme } from "@/theme"

type DesktopSidebarLayoutProps = {
  children: React.ReactNode
  sidebarWidth?: number
}

export function DesktopSidebarLayout({ children, sidebarWidth }: DesktopSidebarLayoutProps) {
  const theme = useTheme()

  const childrenArray = Children.toArray(children)
  if (childrenArray.length !== 2) {
    throw new Error("DesktopSideBySide requires exactly two children")
  }

  return (
    <View
      style={{
        display: "flex",
        flexDirection: "row",
        width: "100%",
        height: "100%",
      }}
    >
      <View
        style={{
          width: sidebarWidth ?? 300,
          height: "100%",
          borderRightWidth: 1,
          borderColor: theme.grayScale[4],
        }}
      >
        {childrenArray[0]}
      </View>
      <View style={{ flex: 1, height: "100%" }}>{childrenArray[1]}</View>
    </View>
  )
}
