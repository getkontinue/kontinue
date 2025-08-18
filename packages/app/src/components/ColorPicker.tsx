import { useState } from "react"
import { Modal, StyleSheet, View } from "react-native"

import RColorPicker, { HueSlider, Panel1, Swatches } from "reanimated-color-picker"

import { useModal } from "@/components/ui/KModal"
import { constants } from "@/theme"
import { getColorName } from "@/util/colorNames"

import { KButton, KModal, KText } from "./ui"

const SWATCHES_COLORS1 = ["#f44336", "#E91E63", "#9C27B0", "#673AB7", "#3F51B5", "#2196F3"]

const SWATCHES_COLORS2 = ["#00BCD4", "#4CAF50", "#8BC34A", "#CDDC39", "#FFEB3B", "#FF9800"]

type ColorPickerProps = {
  value: string
  onChange?: (color: string) => void
  onComplete?: (color: string) => void
}

type CloseButtonProps = {
  onPress: () => void
}

function CloseButton({ onPress }: CloseButtonProps) {
  const modal = useModal()
  return (
    <KButton
      variant="soft"
      onPress={() => {
        onPress()
        modal.close()
      }}
    >
      <KText>Close</KText>
    </KButton>
  )
}

export function ColorPicker({ value, onChange, onComplete }: ColorPickerProps) {
  const [pickedValue, setPickedValue] = useState(value)

  return (
    <RColorPicker
      value={pickedValue}
      onCompleteJS={(newVal) => {
        setPickedValue(newVal.hex)
        onChange?.(newVal.hex)
      }}
    >
      <View style={{ gap: 16 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Swatches colors={[value]} swatchStyle={styles.swatch} />
            <KText style={{ fontWeight: 600 }}>{getColorName(value)}</KText>
          </View>

          <KModal
            trigger={
              <KButton variant="soft">
                <KText>Change</KText>
              </KButton>
            }
            variant="center"
          >
            <View style={{ paddingHorizontal: 12, gap: 24 }}>
              <Panel1 />
              <HueSlider />
              <Swatches colors={SWATCHES_COLORS1} swatchStyle={styles.swatch} style={{ gap: constants.spacing[2] }} />
              <Swatches colors={SWATCHES_COLORS2} swatchStyle={styles.swatch} style={{ gap: constants.spacing[2] }} />
              <CloseButton
                onPress={() => {
                  onComplete?.(pickedValue)
                }}
              />
            </View>
          </KModal>
        </View>
      </View>
    </RColorPicker>
  )
}

const styles = StyleSheet.create({
  swatch: { shadowOpacity: 0, shadowRadius: 0, elevation: 0, marginBottom: 0, marginHorizontal: 0 },
})
