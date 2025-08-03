import { View } from "react-native"

import { Slot } from "expo-router"

import { DesktopSidebarLayout } from "@/components/DesktopSidebarLayout"
import { KText } from "@/components/ui"
import { getLayout } from "@/util/display"

export default function HomeLayout() {
  const layout = getLayout()

  if (layout === "mobile") {
    return <Slot />
  }

  return (
    <DesktopSidebarLayout>
      <Slot />
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <KText>Welcome to the Home Layout</KText>
      </View>
    </DesktopSidebarLayout>
  )
}
