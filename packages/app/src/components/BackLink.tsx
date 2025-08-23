import { Link, router } from "expo-router"
import { ChevronLeftIcon } from "lucide-react-native"

import { KButton, KIcon, KText } from "./ui"

export function BackLink() {
  return (
    <KButton
      variant="ghost"
      icon
      style={{ gap: 0 }}
      onPress={() => {
        router.back()
      }}
    >
      <KIcon size="slot">
        <ChevronLeftIcon />
      </KIcon>
      <KText style={{ fontSize: 16 }}>Back</KText>
    </KButton>
  )
}
