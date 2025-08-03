import { Slot } from "expo-router"

import { DesktopSidebarLayout } from "@/components/DesktopSidebarLayout"
import { getLayout } from "@/util/display"

import HomeScreen from "../(tabs)/(home)/index"

export default function SharedLayout() {
  const layout = getLayout()

  if (layout === "mobile") {
    return <Slot />
  }

  return (
    <DesktopSidebarLayout>
      <HomeScreen />
      <Slot />
    </DesktopSidebarLayout>
  )
}
