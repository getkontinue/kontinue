import { useState } from "react"
import { StyleSheet, View, type ViewStyle } from "react-native"

import DateTimePicker, { type DateType, useDefaultStyles } from "react-native-ui-datepicker"

import { parseDate } from "@/localisation/dates"
import { constants } from "@/theme/constants"

import { KButton } from "./KButton"
import { KPopup } from "./KPopup"
import { KText } from "./KText"

export interface KDatePickerProps {
  initialDate?: DateType
  onChange?: (date: Date) => void
  trigger: React.ReactNode
  disabled?: boolean
  style?: ViewStyle
}

export function KDatePicker({ initialDate, onChange, trigger, disabled = false }: KDatePickerProps) {
  const defaultStyles = useDefaultStyles()
  const [selected, setSelected] = useState<DateType>(initialDate)
  const [isVisible, setIsVisible] = useState(false)

  const handleDateChange = ({ date }: { date: DateType }) => {
    setSelected(date)
  }

  const handleConfirm = () => {
    onChange?.(parseDate(selected)!)
  }

  return (
    <KPopup
      trigger={trigger}
      disabled={disabled}
      onOpen={() => setIsVisible(true)}
      onClose={() => setIsVisible(false)}
      open={isVisible}
    >
      <DateTimePicker mode="single" date={selected} onChange={handleDateChange} styles={defaultStyles} />
      <View style={styles.buttonRow}>
        <KButton onPress={() => setIsVisible(false)} variant="outline">
          <KText>Cancel</KText>
        </KButton>
        <KButton onPress={handleConfirm}>
          <KText>Confirm</KText>
        </KButton>
      </View>
    </KPopup>
  )
}

const styles = StyleSheet.create({
  buttonRow: {
    flexDirection: "row",
    gap: constants.spacing[2],
    justifyContent: "flex-end",
  } as ViewStyle,
})
