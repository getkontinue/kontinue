import type { ReactElement } from "react"
import { StyleSheet, View } from "react-native"

import type { LucideIcon } from "lucide-react-native"

import { KButton, KIcon } from "@/components/ui"
import { usePlatformScrollInsets } from "@/hooks/usePlatformScrollInsets"
import { constants } from "@/theme"

type FabProps = {
  onPress?: () => void
  icon: ReactElement<LucideIcon>
}

export function Fab({ onPress, icon }: FabProps) {
  const scrollInsets = usePlatformScrollInsets()

  return (
    <View style={[styles.fab, { bottom: scrollInsets.bottom }]}>
      <KButton variant="primary" onPress={onPress} style={styles.fabButton}>
        <KIcon>{icon}</KIcon>
      </KButton>
    </View>
  )
}

const styles = StyleSheet.create({
  fab: {
    position: "absolute",
    right: constants.spacing[4],
  },
  fabButton: {
    width: constants.spacing[8],
    height: constants.spacing[8],
    borderRadius: constants.spacing[6],
  },
})
